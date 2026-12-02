// Captures the machine, virtual devices, toolchains and framework versions for every run (results/<run>/env.json),
// so reports can show exactly where numbers came from and never mix runs from different environments.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { homedir, cpus, totalmem } from 'node:os'
import { join } from 'node:path'
import { probe, which } from './exec'
import { ROOT } from './manifest'

export type Environment = {
  capturedAt: string
  host: Record<string, string | number | undefined>
  ios?: Record<string, string | undefined>
  android?: Record<string, string | undefined>
  toolchains: Record<string, string | undefined>
  frameworks: Record<string, string | undefined>
  repo: Record<string, string | boolean | undefined>
  /** Hash of the fields that make results comparable (host hardware/OS + virtual device + toolchain majors). */
  fingerprint: string
}

const json = <T = any>(text: string | undefined): T | undefined => {
  try { return text ? (JSON.parse(text) as T) : undefined } catch { return undefined }
}
const first = (text: string | undefined) => text?.split('\n')[0]?.trim()

export function hostInfo(): Environment['host'] {
  if (process.platform !== 'darwin') {
    return { os: `${process.platform} ${probe(['uname', '-r'])}`, cpu: cpus()[0]?.model, cores: cpus().length, ramGB: Math.round(totalmem() / 2 ** 30) }
  }
  const hw = json<any>(probe(['system_profiler', 'SPHardwareDataType', '-json']))?.SPHardwareDataType?.[0] ?? {}
  const batt = probe(['pmset', '-g', 'batt']) ?? ''
  return {
    model: hw.machine_name,                                // e.g. MacBook Pro
    modelIdentifier: probe(['sysctl', '-n', 'hw.model']),   // e.g. Mac15,8
    chip: hw.chip_type ?? probe(['sysctl', '-n', 'machdep.cpu.brand_string']), // e.g. Apple M3 Max
    cores: hw.number_processors,                            // e.g. "proc 16:12:4" (total:performance:efficiency)
    performanceCores: probe(['sysctl', '-n', 'hw.perflevel0.physicalcpu']),
    efficiencyCores: probe(['sysctl', '-n', 'hw.perflevel1.physicalcpu']),
    ram: hw.physical_memory,
    macOS: `${probe(['sw_vers', '-productVersion'])} (${probe(['sw_vers', '-buildVersion'])})`,
    powerSource: /AC Power/.test(batt) ? 'AC' : /Battery Power/.test(batt) ? 'battery' : 'unknown',
    lowPowerMode: /lowpowermode\s+1/.test(probe(['pmset', '-g']) ?? '') ? 'on' : 'off',
    thermal: thermalState(),
  }
}

export function thermalState(): string | undefined {
  if (process.platform !== 'darwin') return undefined
  const out = probe(['pmset', '-g', 'therm']) ?? ''
  const limit = out.match(/CPU_Speed_Limit\s*=\s*(\d+)/)?.[1]
  const warn = /No thermal warning level has been recorded/.test(out) ? 'nominal' : out.match(/thermal warning level[^\n]*/i)?.[0]
  return [warn, limit ? `cpu-speed-limit ${limit}%` : undefined].filter(Boolean).join(', ') || undefined
}

export function iosInfo(udid: string | undefined): Environment['ios'] {
  if (process.platform !== 'darwin' || !udid) return undefined
  const list = json<any>(probe(['xcrun', 'simctl', 'list', '-j', 'devices', 'runtimes', 'devicetypes'])) ?? {}
  let device: any, runtimeId: string | undefined
  for (const [rt, devs] of Object.entries<any[]>(list.devices ?? {})) {
    const hit = devs.find((d) => d.udid === udid)
    if (hit) { device = hit; runtimeId = rt }
  }
  const runtime = (list.runtimes ?? []).find((r: any) => r.identifier === runtimeId)
  const type = (list.devicetypes ?? []).find((t: any) => t.identifier === device?.deviceTypeIdentifier)
  const xcode = probe(['xcodebuild', '-version'])?.split('\n') ?? []
  return {
    simulatorName: device?.name,
    deviceType: type?.name ?? device?.deviceTypeIdentifier,
    runtime: runtime ? `${runtime.name} (${runtime.buildversion})` : runtimeId,
    udid,
    xcode: xcode.length ? `${xcode[0]?.replace('Xcode ', '')} (${xcode[1]?.replace('Build version ', '')})` : undefined,
    simulatorApp: probe(['defaults', 'read', '/Applications/Xcode.app/Contents/Developer/Applications/Simulator.app/Contents/Info', 'CFBundleShortVersionString']),
  }
}

export function androidInfo(serial: string | undefined): Environment['android'] {
  if (!serial) return undefined
  const adb = (...a: string[]) => probe(['adb', '-s', serial, ...a])
  const prop = (p: string) => adb('shell', 'getprop', p)
  const avdName = first(adb('emu', 'avd', 'name'))
  const avdConfig = avdName ? readIni(join(homedir(), '.android/avd', `${avdName}.avd`, 'config.ini')) : {}
  const sysImageDir = avdConfig['image.sysdir.1']
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
  const sysImageProps = sdk && sysImageDir ? readIni(join(sdk, sysImageDir, 'source.properties')) : {}
  return {
    serial,
    isEmulator: prop('ro.kernel.qemu') === '1' || serial.startsWith('emulator-') ? 'yes' : 'no',
    avdName,
    deviceProfile: avdConfig['hw.device.name'] ?? prop('ro.product.model'),
    apiLevel: prop('ro.build.version.sdk'),
    androidVersion: prop('ro.build.version.release'),
    abi: prop('ro.product.cpu.abi'),
    systemImage: sysImageDir ? `${sysImageDir.replace(/\/$/, '')} rev ${sysImageProps['Pkg.Revision'] ?? '?'}` : undefined,
    systemImageTag: avdConfig['tag.id'],
    fingerprint: prop('ro.build.fingerprint'),
    emulatorVersion: first(probe(['emulator', '-version']) ?? (sdk ? probe([join(sdk, 'emulator/emulator'), '-version']) : undefined)),
    ramMB: avdConfig['hw.ramSize'],
    cpuCores: avdConfig['hw.cpu.ncore'],
    gpuMode: avdConfig['hw.gpu.mode'],
    dataPartition: avdConfig['disk.dataPartition.size'],
    bootMode: avdConfig['fastboot.forceColdBoot'] === 'yes' ? 'cold boot' : avdConfig['fastboot.forceFastBoot'] === 'yes' ? 'quick boot (snapshot)' : undefined,
    screen: `${avdConfig['hw.lcd.width'] ?? '?'}x${avdConfig['hw.lcd.height'] ?? '?'} @${avdConfig['hw.lcd.density'] ?? '?'}dpi`,
  }
}

function readIni(path: string): Record<string, string> {
  if (!existsSync(path)) return {}
  return Object.fromEntries(
    readFileSync(path, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
  )
}

export function toolchains(): Environment['toolchains'] {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
  const ndk = sdk ? probe(['sh', '-c', `ls -1 "${sdk}/ndk" 2>/dev/null | tr '\\n' ' '`]) : undefined
  const buildTools = sdk ? probe(['sh', '-c', `ls -1 "${sdk}/build-tools" 2>/dev/null | tail -1`]) : undefined
  return {
    bun: probe(['bun', '--version']),
    node: probe(['node', '--version']),
    java: first(probe(['sh', '-c', 'java -version 2>&1 | grep -v JAVA_TOOL_OPTIONS'])),
    rustc: probe(['rustc', '-V']),
    cocoapods: which('pod') ? probe(['pod', '--version']) : undefined,
    xcodegen: which('xcodegen') ? probe(['xcodegen', '--version']) : undefined,
    androidSdk: sdk,
    androidBuildTools: buildTools,
    ndkInstalled: ndk,
    cmake: first(probe(['cmake', '--version'])),
  }
}

export function frameworkVersions(): Environment['frameworks'] {
  const pkg = (path: string) => json<any>(existsSync(path) ? readFileSync(path, 'utf8') : undefined)?.version
  const exactSha = probe(['git', '-C', join(ROOT, 'vendor/exact'), 'rev-parse', 'HEAD'])
  return {
    'nitro-ui-renderer': pkg(join(ROOT, 'apps/feed/nitroui/node_modules/nitro-ui-renderer/package.json')),
    'nitro-ui-cli': pkg(join(ROOT, 'apps/feed/nitroui/node_modules/nitro-ui-cli/package.json')),
    exact: exactSha ? `${exactSha.slice(0, 12)} (${probe(['git', '-C', join(ROOT, 'vendor/exact'), 'log', '-1', '--format=%cs'])})` : undefined,
    expo: pkg(join(ROOT, 'apps/feed/expo/node_modules/expo/package.json')),
    'react-native': pkg(join(ROOT, 'apps/feed/expo/node_modules/react-native/package.json')),
    '@shopify/flash-list': pkg(join(ROOT, 'apps/feed/expo/node_modules/@shopify/flash-list/package.json')),
    react: pkg(join(ROOT, 'apps/feed/nitroui/node_modules/react/package.json')),
  }
}

export function repoInfo(): Environment['repo'] {
  return {
    commit: probe(['git', '-C', ROOT, 'rev-parse', '--short=12', 'HEAD']),
    branch: probe(['git', '-C', ROOT, 'rev-parse', '--abbrev-ref', 'HEAD']),
    dirty: (probe(['git', '-C', ROOT, 'status', '--porcelain', '--', 'apps', 'packages', 'bench']) ?? '').length > 0,
  }
}

export function captureEnvironment(opts: { iosUdid?: string; androidSerial?: string }): Environment {
  const host = hostInfo()
  const ios = iosInfo(opts.iosUdid)
  const android = androidInfo(opts.androidSerial)
  const tc = toolchains()
  const comparable = {
    host: [host.modelIdentifier, host.chip, host.ram, host.macOS ?? host.os],
    ios: ios && [ios.deviceType, ios.runtime, ios.xcode],
    android: android && [android.avdName, android.deviceProfile, android.systemImage, android.emulatorVersion, android.ramMB, android.cpuCores],
  }
  return {
    capturedAt: new Date().toISOString(),
    host,
    ios,
    android,
    toolchains: tc,
    frameworks: frameworkVersions(),
    repo: repoInfo(),
    fingerprint: createHash('sha256').update(JSON.stringify(comparable)).digest('hex').slice(0, 12),
  }
}

/** Human-readable block for reports and the console. */
export function describeEnvironment(env: Environment): string {
  const h = env.host
  const hostParts = [
    [h.model, h.modelIdentifier && `(${h.modelIdentifier})`].filter(Boolean).join(' '),
    h.chip ?? h.cpu,
    h.performanceCores ? `${h.performanceCores}P+${h.efficiencyCores}E cores` : `${h.cores} cores`,
    `${h.ram ?? `${h.ramGB} GB`} RAM`,
    h.macOS ? `macOS ${h.macOS}` : h.os,
    h.powerSource && `power: ${h.powerSource}`,
    h.lowPowerMode && `low power: ${h.lowPowerMode}`,
    h.thermal && `thermal: ${h.thermal}`,
  ].filter(Boolean)
  const lines = [`Host: ${hostParts.join(', ')}`]
  if (env.ios) lines.push(`iOS Simulator: ${env.ios.deviceType} "${env.ios.simulatorName}", ${env.ios.runtime}, Xcode ${env.ios.xcode}`)
  if (env.android) {
    const a = env.android
    lines.push(`Android ${a.isEmulator === 'yes' ? 'Emulator' : 'device'}: ${a.avdName ?? a.serial} (${a.deviceProfile}), Android ${a.androidVersion} / API ${a.apiLevel} ${a.abi}, image ${a.systemImage ?? '?'} [${a.systemImageTag ?? '?'}], emulator ${a.emulatorVersion ?? '?'}, ${a.ramMB ?? '?'} MB RAM, ${a.cpuCores ?? '?'} cores, GPU ${a.gpuMode ?? '?'}, ${a.screen}, ${a.bootMode ?? ''}`)
  }
  const f = env.frameworks
  lines.push(`Frameworks: NitroUI ${f['nitro-ui-renderer']}, Exact ${f.exact}, Expo ${f.expo} / RN ${f['react-native']}`)
  lines.push(`Repo: ${env.repo.commit}${env.repo.dirty ? ' (dirty)' : ''}   Environment fingerprint: ${env.fingerprint}`)
  return lines.join('\n')
}
