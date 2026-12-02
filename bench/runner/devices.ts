import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { probe, run, which } from './exec'

/**
 * Standard virtual devices, so runs on different Macs use identical emulator/simulator configs.
 * Recorded in results via env.ts; change them here (and say so in docs/METHODOLOGY.md) when bumping.
 */
export const STANDARD = {
  android: {
    avd: 'bench-pixel-api36',
    systemImage: 'system-images;android-36;google_apis;arm64-v8a',
    device: 'pixel_8',
    config: { 'hw.ramSize': '4096', 'hw.cpu.ncore': '4', 'hw.gpu.mode': 'host', 'disk.dataPartition.size': '8G', 'fastboot.forceColdBoot': 'yes', 'hw.keyboard': 'yes' },
  },
  ios: { name: 'bench-iphone', deviceTypePreference: /iPhone \d+ Pro$/ },
}

export function setupAndroid(opts: { start: boolean }) {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
  if (!sdk) throw new Error('Set ANDROID_HOME to your Android SDK')
  const tool = (name: string) => [join(sdk, 'cmdline-tools/latest/bin', name), name].find((p) => existsSync(p) || which(p))!
  const s = STANDARD.android
  run(['sh', '-c', `yes | "${tool('sdkmanager')}" "${s.systemImage}" "emulator" "platform-tools"`])
  const exists = (probe([join(sdk, 'emulator/emulator'), '-list-avds']) ?? '').split('\n').includes(s.avd)
  if (!exists) run(['sh', '-c', `echo no | "${tool('avdmanager')}" create avd -n ${s.avd} -k "${s.systemImage}" -d ${s.device}`])
  const ini = join(homedir(), '.android/avd', `${s.avd}.avd`, 'config.ini')
  let text = readFileSync(ini, 'utf8')
  for (const [k, v] of Object.entries(s.config)) {
    const line = `${k}=${v}`
    text = new RegExp(`^${k.replace(/\./g, '\\.')}\\s*=.*$`, 'm').test(text) ? text.replace(new RegExp(`^${k.replace(/\./g, '\\.')}\\s*=.*$`, 'm'), line) : `${text.trimEnd()}\n${line}\n`
  }
  writeFileSync(ini, text)
  console.log(`AVD ${s.avd} ready (${ini}).`)
  if (opts.start) {
    run(['sh', '-c', `nohup "${join(sdk, 'emulator/emulator')}" -avd ${s.avd} -no-snapshot -no-boot-anim -no-audio >/tmp/bench-emulator.log 2>&1 &`])
    run(['adb', 'wait-for-device'])
    run(['sh', '-c', 'until [ "$(adb shell getprop sys.boot_completed | tr -d \'\\r\')" = "1" ]; do sleep 2; done'])
    // Fewer moving parts while measuring.
    for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) run(['adb', 'shell', 'settings', 'put', 'global', k, '1'], { quiet: true })
    console.log('Emulator booted.')
  }
}

export function setupIOS() {
  const list = JSON.parse(probe(['xcrun', 'simctl', 'list', '-j']) ?? '{}')
  const runtime = (list.runtimes ?? []).filter((r: any) => r.isAvailable && r.platform === 'iOS').sort((a: any, b: any) => a.version.localeCompare(b.version, undefined, { numeric: true })).pop()
  if (!runtime) throw new Error('No iOS simulator runtime installed (Xcode > Settings > Components)')
  const types = (runtime.supportedDeviceTypes ?? list.devicetypes ?? []).filter((t: any) => STANDARD.ios.deviceTypePreference.test(t.name))
  const type = types.sort((a: any, b: any) => a.name.localeCompare(b.name, undefined, { numeric: true })).pop()
  if (!type) throw new Error('No "iPhone NN Pro" device type for the newest runtime')
  const existing = (list.devices?.[runtime.identifier] ?? []).find((d: any) => d.name === STANDARD.ios.name)
  const udid = existing?.udid ?? run(['xcrun', 'simctl', 'create', STANDARD.ios.name, type.identifier, runtime.identifier]).stdout.trim()
  run(['xcrun', 'simctl', 'boot', udid], { allowFail: true })
  run(['xcrun', 'simctl', 'bootstatus', udid, '-b'], { quiet: true })
  console.log(`Simulator ${STANDARD.ios.name}: ${type.name}, ${runtime.name} (${udid})`)
}
