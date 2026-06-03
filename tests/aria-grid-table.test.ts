import { describe, expect, it } from 'vitest'
import { domToBlocks } from '@/content/dom-to-blocks'
import type { TableBlock } from '@/shared/conversation'

// ❌ 某些平台（Mistral）的表格不用 <table>，而用 ARIA 网格：<div role="table"> + role="columnheader"
//    + role="cell"，且【无 role="row"】，靠 CSS grid 按列数自动换行。walker 不识别会把每格当独立段落
//    （用户实测 GDP 表散成一行一格）。应按列头数把扁平 cells 切成行、重建为 table 块。
function tableOf(html: string): TableBlock | undefined {
  const root = document.createElement('div')
  root.innerHTML = html
  return domToBlocks(root).find((b): b is TableBlock => b.type === 'table')
}

describe('ARIA 网格表格重建（div role=table，无 <table>/无 role=row）', () => {
  it('按列头数把扁平 cell 切成行', () => {
    const t = tableOf(`
      <div role="table" class="grid">
        <div role="columnheader"><button><span>年份</span></button></div>
        <div role="columnheader"><button><span>中国</span></button></div>
        <div role="columnheader"><button><span>美国</span></button></div>
        <div role="cell">2021</div><div role="cell">17.7</div><div role="cell">23.3</div>
        <div role="cell">2022</div><div role="cell">18.5</div><div role="cell">24.8</div>
      </div>`)
    expect(t).toBeTruthy()
    expect(t!.headers).toEqual(['年份', '中国', '美国'])
    expect(t!.rows.length).toBe(2)
    expect(t!.rows[0]).toEqual(['2021', '17.7', '23.3'])
    expect(t!.rows[1]).toEqual(['2022', '18.5', '24.8'])
  })

  it('有显式 role=row 时按行容器取单元格', () => {
    const t = tableOf(`
      <div role="grid">
        <div role="columnheader">A</div><div role="columnheader">B</div>
        <div role="row"><div role="gridcell">1</div><div role="gridcell">2</div></div>
        <div role="row"><div role="gridcell">3</div><div role="gridcell">4</div></div>
      </div>`)
    expect(t!.headers).toEqual(['A', 'B'])
    expect(t!.rows).toEqual([['1', '2'], ['3', '4']])
  })
})
