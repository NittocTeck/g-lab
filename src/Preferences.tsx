import {History} from './History'
import { Linked } from "./Terms"
import { useEffect, useState } from 'react'
import { Back } from './Back'

interface InstallEvent extends Event {
  prompt(): Promise<void>
}
let installEvent: InstallEvent | undefined

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  installEvent = event as InstallEvent
})
window.addEventListener('appinstalled', () => { installEvent = undefined })

export function Preferences({ unsaved }: { unsaved: boolean }) {
  const [appearance, setAppearance] = useState(document.documentElement.dataset.appearance)
  const [canInstall, setCanInstall] = useState(Boolean(installEvent))
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const available = () => setCanInstall(true)
    const installed = () => setCanInstall(false)
    window.addEventListener('beforeinstallprompt', available)
    window.addEventListener('appinstalled', installed)
    navigator.serviceWorker?.ready.then(() => setReady(true))
    return () => {
      window.removeEventListener('beforeinstallprompt', available)
      window.removeEventListener('appinstalled', installed)
    }
  }, [])
  return <div className="reading">
    <Back />
    <h1>設定</h1><p className="muted">G-Lab v0.14.0</p>
    <section className="panel paper mt-6 space-y-4 leading-relaxed">
      <fieldset>
        <legend className="text-xl font-bold">外観</legend>
        <div className="appearance">
          {Object.entries({system:'自動', light:'ライト', dark:'ダーク'}).map(([mode, label]) =>
            <button key={mode} aria-pressed={appearance === mode} onClick={() => {
              setAppearance(mode)
              window.dispatchEvent(new CustomEvent('appearance', {detail: mode}))
            }}>{label}</button>
          )}
        </div>
        <p className="muted">「自動」は端末の外観設定に合わせます。</p>
      </fieldset>
      <hr className="border-slate-200"/>
      <h2>ホーム画面に追加</h2>
      {matchMedia('(display-mode: standalone)').matches
        ? <p>アプリとして起動しています。</p>
        : canInstall
          ? <button className="primary" onClick={async () => {
            await installEvent?.prompt()
            installEvent = undefined
            setCanInstall(false)
          }}>G-Labをインストール</button>
          : <p>iPhone・iPadではSafariの共有メニューから「ホーム画面に追加」を選びます。対応するAndroidやPCではブラウザのメニューから「アプリをインストール」または「ホーム画面に追加」を選んでください。</p>}
      <hr className="border-slate-200"/>
      <h2>オフライン学習（<Linked>PWA</Linked>）</h2>
      <p>{ready ? '準備完了。通信がなくても教材、演習、実験、用語集を利用できます。' :
        'まだ準備が完了していません。HTTPSまたはlocalhostで本番ビルドを開いてください。'}</p>
      <hr className="border-slate-200"/>
      <History settings/><hr className="border-slate-200"/>
      <h2>学習記録の保存先</h2>
      <p>{unsaved ? '保存先を利用できません。' : <Linked>この端末のブラウザ内に保存します。学習記録にはIndexedDB、配達ロボットの続きにはlocalStorageを使います。ほかの端末との同期はありません。サイトデータを消去すると記録も削除されます。</Linked>}</p>
    </section>
  </div>
}

