import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

type Stage = '离线标注' | '影子对照' | '灰度 A/B' | '全量观测';

export function MetricsBuilderWidget() {
  const [windowLabel, setWindowLabel] = useState('最近 14 天');
  const [scope, setScope] = useState('售后未收到货查询任务');
  const [sampleSize, setSampleSize] = useState('1200');
  const [baseline, setBaseline] = useState('规则流程与人工对照');
  const [stage, setStage] = useState<Stage>('灰度 A/B');
  const [rateBefore, setRateBefore] = useState('');
  const [rateAfter, setRateAfter] = useState('');
  const [p95Before, setP95Before] = useState('');
  const [p95After, setP95After] = useState('');
  const [handoffBefore, setHandoffBefore] = useState('');
  const [handoffAfter, setHandoffAfter] = useState('');
  const [copied, setCopied] = useState(false);

  const warnings: string[] = [];
  const parsedN = Number(sampleSize.replace(/,/g, '').trim());
  if (!windowLabel.trim()) warnings.push('缺少时间窗：结论无法复核。');
  if (!baseline.trim()) warnings.push('缺少对比基线：无法判断增量收益。');
  if (!Number.isFinite(parsedN) || parsedN <= 0) {
    warnings.push('样本量 N 为空或无效：不要报百分比变化。');
  } else if (parsedN < 100) {
    warnings.push('样本量小于 100：波动显著，建议标注仅代表小规模验证。');
  }
  const hasRealRate = Boolean(rateBefore.trim() && rateAfter.trim());
  if (!hasRealRate) {
    warnings.push('未填写真实前后数值：请使用占位表述，切勿编造线上数据。');
  }
  if (stage === '离线标注') {
    warnings.push('当前为离线标注阶段：不能将离线指标等价表述为线上人工替代率。');
  }

  const output = `在【${windowLabel || '时间窗'}】内，基于【${stage}】阶段对【${scope || '任务范围'}】的【${sampleSize || 'N'}】个有效任务，与【${baseline || '基线'}】相比：正确终态完成率从【${rateBefore || 'A'}】变为【${rateAfter || 'B'}】；终态 P95 从【${p95Before || 'A'}】变为【${p95After || 'B'}】；人工介入率从【${handoffBefore || 'A'}】变为【${handoffAfter || 'B'}】。统计分母包含失败与转人工样本，不含调用成功但终态未核验的回复。`;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div className="lab-shell">
      <div className="lab-header">
        <div className="lab-header-text">
          <h3 className="sub-heading">Q11 指标口径合规生成器</h3>
          <span className="lab-header-desc">
            仅在有真实日志时填入实测值；缺少基线、样本或仍处离线阶段时自动给出审计提示。
          </span>
        </div>
        <button type="button" className="btn-secondary" onClick={copyText}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? '已复制模板' : '复制表述'}
        </button>
      </div>

      <div className="lab-body">
        <div className="metrics-grid">
          <label className="metrics-field">
            时间窗
            <input
              className="lab-input"
              value={windowLabel}
              onChange={(e) => setWindowLabel(e.target.value)}
            />
          </label>
          <label className="metrics-field">
            任务范围
            <input className="lab-input" value={scope} onChange={(e) => setScope(e.target.value)} />
          </label>
          <label className="metrics-field">
            有效样本量 N
            <input
              className="lab-input tabular"
              value={sampleSize}
              onChange={(e) => setSampleSize(e.target.value)}
              inputMode="numeric"
            />
          </label>
          <label className="metrics-field">
            对比基线
            <input
              className="lab-input"
              value={baseline}
              onChange={(e) => setBaseline(e.target.value)}
            />
          </label>
          <label className="metrics-field">
            验证阶段
            <select
              className="lab-select"
              value={stage}
              onChange={(e) => setStage(e.target.value as Stage)}
            >
              <option value="离线标注">离线标注</option>
              <option value="影子对照">影子对照</option>
              <option value="灰度 A/B">灰度 A/B</option>
              <option value="全量观测">全量观测</option>
            </select>
          </label>
          <div className="metrics-field">
            正确终态完成率（前 / 后）
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="lab-input tabular"
                placeholder="A"
                value={rateBefore}
                onChange={(e) => setRateBefore(e.target.value)}
              />
              <input
                className="lab-input tabular"
                placeholder="B"
                value={rateAfter}
                onChange={(e) => setRateAfter(e.target.value)}
              />
            </div>
          </div>
          <div className="metrics-field">
            终态 P95（前 / 后）
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="lab-input tabular"
                placeholder="A"
                value={p95Before}
                onChange={(e) => setP95Before(e.target.value)}
              />
              <input
                className="lab-input tabular"
                placeholder="B"
                value={p95After}
                onChange={(e) => setP95After(e.target.value)}
              />
            </div>
          </div>
          <div className="metrics-field">
            人工介入率（前 / 后）
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="lab-input tabular"
                placeholder="A"
                value={handoffBefore}
                onChange={(e) => setHandoffBefore(e.target.value)}
              />
              <input
                className="lab-input tabular"
                placeholder="B"
                value={handoffAfter}
                onChange={(e) => setHandoffAfter(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="callout-box">
          <span className="callout-label">生成的合规表达</span>
          <p className="prose" style={{ maxWidth: 'none' }}>
            {output}
          </p>
        </div>

        {warnings.length > 0 ? (
          <div className="status-band warn" role="status">
            <strong>口径审计提示：</strong>
            {warnings.join(' ')}
          </div>
        ) : (
          <div className="status-band ok" role="status">
            已满足基础可审计口径：包含时间窗、阶段、有效样本、对比基线与前后实测值。
          </div>
        )}
      </div>
    </div>
  );
}
