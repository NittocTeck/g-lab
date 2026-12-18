import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { preview } from 'vite'

let server, browser, url
before(async () => {
  server = await preview({ preview: {host: '127.0.0.1', port: 4180} })
  url = server.resolvedUrls.local[0]
  const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser = await chromium.launch({executablePath})
})
after(async () => {
  await browser?.close()
  await server?.close()
})

test('responsive dashboard and PWA assets', async () => {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  await page.locator('.hero').waitFor({timeout: 6000})
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({width, height:900})
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
    if (process.env.CAPTURES) await page.screenshot({path:process.env.CAPTURES + '/home-' + width + '.png', fullPage:true})
  }
  const manifest = await (await page.request.get(url + 'manifest.webmanifest')).json()
  assert.equal(manifest.display,'standalone')
  for (const icon of manifest.icons) {
    const size = await page.evaluate(async src => {
      const image = new Image()
      image.src = src
      await image.decode()
      return image.width + 'x' + image.height
    },icon.src)
    assert.equal(size, icon.sizes)
  }
  assert.deepEqual(errors, [])
  await page.close()
})

test('complete a lesson, answer, reload offline, search and experiment', async () => {
  const page = await browser.newPage({ viewport:{width:390,height:844} })
  page.setDefaultTimeout(7500)
  page.on('pageerror', console.error)
  page.on('console', msg => { if(msg.type() === 'error') console.log(msg.text()) })
  await page.goto(url)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.getByText('学習をはじめる').click()
  await page.getByText('確認問題に進む').click()
  await page.getByText(/ダートマス会議/).click()
  await page.getByText('正解！').waitFor()
  await page.getByText('次の問題').click()
  await page.getByText(/画像圧縮/).click()
  await page.getByText('結果を見る').click()
  await page.getByText('2問中 1問正解').waitFor()
  await page.getByRole('navigation').getByText('ホーム').click()
  await page.getByText('機械学習のしくみ').waitFor()
  await page.context().setOffline(true)
  await page.reload()
  await page.getByText('機械学習のしくみ').waitFor()
  assert.deepEqual(await page.locator('dd').allTextContents(), ['1日', '2問', '50%', '1/ 8 章'])
  await page.getByText('詳しく見る').click()
  await page.getByText('1 / 2 問正解').waitFor()
  await page.getByRole('navigation').getByText('用語集').click()
  await page.getByRole('searchbox').fill('relu')
  await page.getByText('1件の用語').waitFor()
  await page.getByRole('navigation').getByText('AI実験室').click()
  await page.getByText(/出力 1/).waitFor()
  await page.getByRole('slider').first().press('Home')
  await page.getByText(/出力 0/).waitFor()
  await page.close()
})

test('term dialog, review list and latest answer per question offline', async () => {
  const page=await browser.newPage({viewport:{width:375,height:780}})
  page.setDefaultTimeout(4500)
  await page.goto(url+'#learn/1')
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await page.locator('.keyword').first().click()
  const d=page.locator('dialog')
  await d.locator('.tag').first().click()
  await d.getByText('前の用語',{exact:false}).click()
  await page.keyboard.press('Escape')
  await page.goto(url+'#terms')
  await page.getByRole('searchbox').fill('汎化性能')
  await page.locator('.reading button.panel').first().click()
  await d.getByText('復習リストに追加').click()
  await d.getByText('4',{exact:true}).click()
  for (let r=0;r<2;r++) {
    await d.getByText(/練習する/).click()
    for (const text of ['学習に使っていない','練習で見なかった','汎化性能']) {
      const choice=d.locator('.choice').filter({hasText:text})
      if(r===0 && text==='汎化性能') await d.locator('.choice').filter({hasNotText:text}).first().click()
      else await choice.click()
      await d.getByText(text==='汎化性能'?'評価を見る':'次へ',{exact:true}).click()
    }
    await d.getByText('自動評価　Lv.'+(r===0?3:5)).waitFor()
  }
  await page.context().setOffline(true)
  await page.reload()
  await page.getByText('復習リスト',{exact:true}).click()
  await page.getByText('1件の用語',{exact:true}).waitFor()
  await page.getByText(/自己 Lv.4.*自動 Lv.5/).click()
  await d.getByText(/3問中 3問正解/).waitFor()
  await page.close()
})

test('appearance follows system and preserves manual overrides offline', async () => {
  const page = await browser.newPage({colorScheme:'dark',viewport:{width:390,height:844}})
  page.setDefaultTimeout(7000)
  await page.goto(url+'#settings')
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  const theme = () => page.locator('html').getAttribute('data-theme')
  assert.equal(await theme(),'dark')
  await page.getByRole('button',{name:'ライト'}).click()
  await page.context().setOffline(true)
  await page.reload()
  assert.equal(await theme(),'light')
  await page.getByRole('button',{name:'ダーク'}).click()
  await page.emulateMedia({colorScheme:'light'})
  assert.equal(await theme(),'dark')
  await page.goto(url+'#learn/1')
  await page.locator('.keyword').first().click()
  assert.equal(await page.locator('dialog').evaluate(d=>getComputedStyle(d).backgroundColor),'rgb(23, 38, 52)')
  await page.keyboard.press('Escape')
  await page.goto(url+'#settings')
  await page.getByRole('button',{name:'自動'}).click()
  assert.equal(await theme(),'light')
  await page.emulateMedia({colorScheme:'dark'})
  await page.waitForSelector('html[data-theme=dark]')
  await page.close()
})

test('dataset worker, exclusions, storage and leakage',async()=>{
 const p=await browser.newPage({viewport:{width:390,height:780}})
 p.setDefaultTimeout(5000)
 await p.goto(url+'#lab')
 const click=async s=>p.getByText(s,{exact:true}).first().click()
 await click('データセット管理')
 await click('新規作成')
 await click('生成')
 await p.getByLabel('正解の数式').fill('sqrt(A)')
 await p.getByLabel('A 最小').fill('1')
 await p.getByLabel('B 最大').fill('0')
 await p.getByLabel('生成方法').selectOption('全組み合わせ')
 await click('生成して確認')
 await click('この10件を反映')
 await click('分割')
 await click('実験')
 await p.getByRole('slider').last().press('End')
 await click('自動分割を適用')
 await p.getByText(/訓練と重複するテスト例が2件/).waitFor()
 await click('保存')
 await p.getByText('新しいデータセット',{exact:true}).waitFor()
 await p.reload()
 await click('新しいデータセット')
 await p.getByText(/訓練と重複するテスト例が2件/).waitFor()
 await p.close()
})
