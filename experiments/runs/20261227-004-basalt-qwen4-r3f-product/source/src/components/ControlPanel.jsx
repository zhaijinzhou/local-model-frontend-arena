// 8. 切换材质颜色的控制面板（DOM 覆盖层，不挡 3D 交互）
export default function ControlPanel({ colorways, active, onSelect, autoRotate, onToggleRotate }) {
  return (
    <aside className="panel">
      <span className="panel-title">机身配色</span>
      <div className="swatches" role="group" aria-label="切换机身配色">
        {colorways.map((c) => (
          <button
            key={c.id}
            type="button"
            title={c.name}
            aria-label={c.name}
            aria-pressed={c.id === active.id}
            className={c.id === active.id ? 'swatch active' : 'swatch'}
            style={{ background: c.color }}
            onClick={() => onSelect(c)}
          />
        ))}
      </div>
      <span className="panel-current">当前：{active.name}</span>
      <label className="toggle">
        <input type="checkbox" checked={autoRotate} onChange={onToggleRotate} />
        自动旋转
      </label>
    </aside>
  )
}
