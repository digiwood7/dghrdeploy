// Evaluation print templates and utilities

export type GradeInfo = {
  grade: string;
  label: string;
  color: string;
  printColor: string;
};

export function getGrade(score: number): GradeInfo {
  if (score >= 90) return { grade: "A", label: "최우수", color: "text-purple-600 bg-purple-50", printColor: "#7c3aed" };
  if (score >= 80) return { grade: "B", label: "우수", color: "text-blue-600 bg-blue-50", printColor: "#2563eb" };
  if (score >= 70) return { grade: "C", label: "보통", color: "text-green-600 bg-green-50", printColor: "#16a34a" };
  if (score >= 60) return { grade: "D", label: "다소미흡", color: "text-orange-600 bg-orange-50", printColor: "#ea580c" };
  return { grade: "E", label: "미흡", color: "text-red-600 bg-red-50", printColor: "#dc2626" };
}

export function printHTML(content: string): void {
  const iframe = document.createElement("iframe");
  iframe.style.position = "absolute";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "none";
  iframe.style.left = "-9999px";
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (iframeDoc) {
    iframeDoc.open();
    iframeDoc.write(content);
    iframeDoc.close();
    iframe.onload = () => {
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    };
  }
}

export function generateAdminPrintHTML(params: {
  employeeName: string;
  departmentName: string;
  position: string;
  selfEvaluations: Array<{
    id: string; category: string; item_name: string;
    self_score?: number | null;
  }>;
  peerEvaluations: Array<{
    id: string; item_name: string; item_description: string;
    avg_score?: number | null; evaluator_count?: number;
  }>;
  managerScores: Record<string, number | null>;
  managerComment: string;
  selfTotal: number;
  managerTotal: number;
  peerTotal: number;
  finalScore: number;
  gradeInfo: GradeInfo;
  finalComment: string | null;
}): string {
  const {
    employeeName, departmentName, position,
    selfEvaluations, peerEvaluations,
    managerScores, managerComment,
    selfTotal, managerTotal, peerTotal, finalScore,
    gradeInfo, finalComment,
  } = params;

  const selfEvalRows = selfEvaluations.map((item, idx) => {
    const selfScore = item.self_score || 0;
    const mgrScore = managerScores[item.id] || 0;
    const avgScore = (selfScore + mgrScore) / 2;
    return `
      <tr>
        <td>${idx + 1}</td>
        <td>${item.category === "common" ? "공통" : "직무"}</td>
        <td class="text-left">${item.item_name}</td>
        <td>${item.self_score ?? "-"}</td>
        <td>${mgrScore || "-"}</td>
        <td style="font-weight:bold;color:#2563eb;">${(selfScore > 0 || mgrScore > 0) ? avgScore.toFixed(1) : "-"}</td>
      </tr>
    `;
  }).join("");

  const peerRows = peerEvaluations.map((item, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td class="text-left">
        <div style="font-weight:bold;">${item.item_name}</div>
        <div style="font-size:7px;color:#64748b;">${item.item_description || ""}</div>
      </td>
      <td>${item.evaluator_count || 0}</td>
      <td style="font-weight:bold;color:#4f46e5;">${item.avg_score ? item.avg_score.toFixed(1) : "-"}</td>
    </tr>
  `).join("");

  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${employeeName} 인사평가서</title>
        <style>
          @page { size: A4; margin: 8mm 12mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          html, body { height: 100%; }
          body {
            font-family: 'Malgun Gothic', '맑은 고딕', sans-serif;
            font-size: 9px;
            line-height: 1.25;
            color: #333;
            display: flex;
            flex-direction: column;
            min-height: 100%;
          }
          .content { flex: 1; }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #1e293b;
            padding-bottom: 6px;
            margin-bottom: 8px;
          }
          .header h1 { font-size: 17px; }
          .header .info { font-size: 10px; color: #64748b; margin-top: 2px; }
          .header .logo { font-size: 13px; font-weight: bold; color: #1e293b; }
          .section-title {
            font-size: 10px;
            font-weight: bold;
            margin: 10px 0 4px;
            padding: 3px 6px;
            background: #f1f5f9;
            border-left: 3px solid #1e293b;
          }
          .section-title.peer { border-left-color: #4f46e5; }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 6px;
            font-size: 9px;
          }
          th, td {
            border: 1px solid #cbd5e1;
            padding: 4px 3px;
            text-align: center;
          }
          th { background: #f1f5f9; font-weight: bold; font-size: 9px; }
          .text-left { text-align: left; padding-left: 5px; }
          tfoot td { background: #f8fafc; font-weight: bold; }

          .summary-box {
            border: 2px solid #1e293b;
            padding: 8px;
            margin: 10px 0;
          }
          .summary-box .title { font-size: 10px; font-weight: bold; margin-bottom: 6px; }
          .score-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #f8fafc;
            padding: 6px 10px;
            border-radius: 4px;
          }
          .score-items { display: flex; gap: 14px; }
          .score-item { text-align: center; }
          .score-item .label { font-size: 8px; color: #64748b; }
          .score-item .value { font-size: 13px; font-weight: bold; }
          .final-grade {
            text-align: center;
            padding: 5px 14px;
            border-radius: 4px;
            background: #f0f9ff;
          }
          .final-grade .grade { font-size: 22px; font-weight: bold; }
          .final-grade .label { font-size: 9px; }

          .comment-row { display: flex; gap: 10px; margin: 10px 0; }
          .comment-box {
            flex: 1;
            border: 1px solid #d1d5db;
            padding: 6px 8px;
            min-height: 40px;
            background: #fafafa;
            font-size: 8px;
          }
          .comment-box .label { font-size: 8px; color: #374151; font-weight: bold; margin-bottom: 3px; }
          .comment-box .content { white-space: pre-wrap; line-height: 1.3; }

          .signature-section {
            margin-top: auto;
            padding-top: 10px;
            border-top: 1px solid #e2e8f0;
          }
          .signature-row {
            display: flex;
            justify-content: flex-end;
            gap: 30px;
          }
          .signature-box {
            text-align: center;
            min-width: 120px;
          }
          .signature-box .role { font-size: 9px; margin-bottom: 4px; }
          .signature-box .line {
            border-bottom: 1px solid #333;
            height: 30px;
            margin-bottom: 3px;
          }
          .signature-box .name { font-size: 8px; color: #64748b; }
          .date-line { font-size: 9px; color: #64748b; margin-bottom: 6px; }
        </style>
      </head>
      <body>
        <div class="content">
          <div class="header">
            <div>
              <h1>인사평가서</h1>
              <div class="info">${departmentName} / ${employeeName} (${position})</div>
            </div>
            <div class="logo">DIGIWOOD</div>
          </div>

          <div class="section-title">1. 개인 직무 평가 (70점)</div>
          <table>
            <thead>
              <tr>
                <th style="width:24px;">No</th>
                <th style="width:40px;">구분</th>
                <th>평가 항목</th>
                <th style="width:40px;">본인</th>
                <th style="width:40px;">평가자</th>
                <th style="width:40px;">평균</th>
              </tr>
            </thead>
            <tbody>${selfEvalRows}</tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="text-align:right;padding-right:10px;">소계 (70점 만점)</td>
                <td style="color:#16a34a;">${selfTotal.toFixed(1)}</td>
                <td style="color:#ea580c;">${managerTotal.toFixed(1)}</td>
                <td style="color:#2563eb;">${((selfTotal + managerTotal) / 2).toFixed(1)}</td>
              </tr>
            </tfoot>
          </table>

          <div class="section-title peer">2. 다면 평가 (30점)</div>
          <table>
            <thead>
              <tr>
                <th style="width:24px;">No</th>
                <th>평가 항목</th>
                <th style="width:50px;">평가 인원</th>
                <th style="width:50px;">평균 점수</th>
              </tr>
            </thead>
            <tbody>${peerRows}</tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="text-align:right;padding-right:10px;">소계 (30점 만점)</td>
                <td style="color:#4f46e5;">${peerTotal.toFixed(1)}</td>
              </tr>
            </tfoot>
          </table>

          <div class="summary-box">
            <div class="title">종합 평가</div>
            <div class="score-row">
              <div class="score-items">
                <div class="score-item">
                  <div class="label">본인</div>
                  <div class="value" style="color:#16a34a;">${selfTotal.toFixed(1)}</div>
                </div>
                <div class="score-item">
                  <div class="label">평가자</div>
                  <div class="value" style="color:#ea580c;">${managerTotal.toFixed(1)}</div>
                </div>
                <div class="score-item">
                  <div class="label">개인평균</div>
                  <div class="value" style="color:#2563eb;">${((selfTotal + managerTotal) / 2).toFixed(1)}</div>
                </div>
                <div class="score-item">
                  <div class="label">다면평가</div>
                  <div class="value" style="color:#4f46e5;">${peerTotal.toFixed(1)}</div>
                </div>
                <div class="score-item" style="border-left:2px solid #cbd5e1;padding-left:16px;">
                  <div class="label">최종점수</div>
                  <div class="value">${finalScore.toFixed(1)}</div>
                </div>
              </div>
              <div class="final-grade" style="color:${gradeInfo.printColor};">
                <div class="grade">${gradeInfo.grade}</div>
                <div class="label">${gradeInfo.label}</div>
              </div>
            </div>
          </div>

          <div class="comment-row">
            <div class="comment-box">
              <div class="label">본인 종합 의견</div>
              <div class="content">${finalComment || "(작성된 의견 없음)"}</div>
            </div>
            <div class="comment-box">
              <div class="label">평가자 의견</div>
              <div class="content">${managerComment || "(작성된 의견 없음)"}</div>
            </div>
          </div>
        </div>

        <div class="signature-section">
          <div class="date-line">평가일: ${today}</div>
          <div class="signature-row">
            <div class="signature-box">
              <div class="role">피평가자</div>
              <div class="line"></div>
              <div class="name">${employeeName} (인)</div>
            </div>
            <div class="signature-box">
              <div class="role">평가자</div>
              <div class="line"></div>
              <div class="name">________________ (인)</div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}

export function generateEmployeePrintHTML(params: {
  periodTitle: string;
  startDate: string;
  endDate: string;
  userName: string;
  departmentName: string;
  items: Array<{
    id: string; category: string; item_name: string; item_description: string;
  }>;
  selfScores: Record<string, number | null>;
  selfTotal: number;
  finalComment: string;
}): string {
  const {
    periodTitle, startDate, endDate,
    userName, departmentName,
    items, selfScores, selfTotal, finalComment,
  } = params;

  const evalRows = items.map((item, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td>${item.category === "common" ? "공통" : "직무"}</td>
      <td class="text-left">${item.item_name}</td>
      <td class="desc">${item.item_description}</td>
      <td>${selfScores[item.id] ?? "-"}</td>
    </tr>
  `).join("");

  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${userName} 인사평가서</title>
        <style>
          @page { size: A4; margin: 8mm 10mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          html, body { height: 100%; }
          body {
            font-family: 'Malgun Gothic', sans-serif;
            font-size: 10px;
            line-height: 1.4;
            color: #333;
          }
          .container {
            padding: 2.5mm;
            min-height: 100%;
            display: flex;
            flex-direction: column;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            border-bottom: 2.5px solid #1e293b;
            padding-bottom: 3mm;
            margin-bottom: 4mm;
          }
          .header h1 { font-size: 22px; font-weight: bold; }
          .header .dept { font-size: 13px; color: #2563eb; margin-top: 1.5mm; font-weight: bold; }
          .header .logo { text-align: right; }
          .header .logo .sub { font-size: 9px; color: #94a3b8; }
          .header .logo .main { font-size: 16px; font-weight: bold; color: #475569; letter-spacing: 1px; }
          .info-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 4mm;
          }
          .info-table td {
            border: 1px solid #cbd5e1;
            padding: 2.5mm 3mm;
            font-size: 11px;
          }
          .info-table .label {
            background: #f1f5f9;
            font-weight: bold;
            width: 14%;
            text-align: center;
          }
          .section-title {
            font-size: 13px;
            font-weight: bold;
            margin: 4mm 0 2.5mm 0;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .section-title .num {
            background: #1e293b;
            color: white;
            width: 20px;
            height: 20px;
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 11px;
            margin-right: 2.5mm;
          }
          .section-title .hint { font-size: 9px; color: #64748b; font-weight: normal; }
          table.eval {
            width: 100%;
            border-collapse: collapse;
            font-size: 10px;
            flex: 1;
          }
          table.eval th, table.eval td {
            border: 1px solid #cbd5e1;
            padding: 2mm 1.5mm;
            text-align: center;
          }
          table.eval th {
            background: #f1f5f9;
            font-weight: bold;
            font-size: 10px;
          }
          table.eval td.text-left { text-align: left; padding-left: 2.5mm; }
          table.eval td.desc {
            text-align: left;
            font-size: 9px;
            color: #475569;
            padding-left: 2.5mm;
          }
          table.eval tfoot td {
            background: #f8fafc;
            font-weight: bold;
            font-size: 11px;
          }
          .comment-section {
            margin-top: 4mm;
            border-top: 2px solid #1e293b;
            padding-top: 3mm;
          }
          .comment-title { font-size: 12px; font-weight: bold; margin-bottom: 1.5mm; }
          .comment-box {
            border: 1px solid #cbd5e1;
            padding: 3mm;
            min-height: 28mm;
            background: #fafafa;
            font-size: 10px;
            white-space: pre-wrap;
            line-height: 1.6;
          }
          .summary-box {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 4mm;
            padding: 3mm 5mm;
            background: #f1f5f9;
            border: 1px solid #cbd5e1;
            border-radius: 3mm;
          }
          .summary-box .label { font-size: 12px; font-weight: bold; }
          .summary-box .score { font-size: 24px; font-weight: bold; color: #2563eb; }
          .summary-box .max { font-size: 11px; color: #64748b; font-weight: normal; }
          .signature-section {
            margin-top: 6mm;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
          }
          .signature-date { font-size: 10px; color: #64748b; }
          .signature-box {
            text-align: center;
            width: 30%;
          }
          .signature-box .role { font-size: 10px; margin-bottom: 1.5mm; color: #475569; }
          .signature-box .line { border-bottom: 1px solid #333; height: 10mm; margin-bottom: 1.5mm; }
          .signature-box .name { font-size: 11px; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div>
              <h1>${periodTitle}</h1>
              <div class="dept">부서: ${departmentName}</div>
            </div>
            <div class="logo">
              <div class="sub">Creative Manufacturer</div>
              <div class="main">DIGIWOOD</div>
            </div>
          </div>

          <table class="info-table">
            <tr>
              <td class="label">성 명</td>
              <td style="font-weight:bold;font-size:12px;">${userName}</td>
              <td class="label">부 서</td>
              <td>${departmentName}</td>
              <td class="label">평가기간</td>
              <td>${startDate} ~ ${endDate}</td>
            </tr>
          </table>

          <div class="section-title">
            <span><span class="num">1</span>개인 직무 평가 (70점)</span>
            <span class="hint">5:탁월 4:우수 3:보통 2:미흡 1:부족</span>
          </div>

          <table class="eval">
            <thead>
              <tr>
                <th style="width:30px;">No</th>
                <th style="width:45px;">구분</th>
                <th style="width:80px;">평가항목</th>
                <th>평가기준</th>
                <th style="width:45px;">본인</th>
              </tr>
            </thead>
            <tbody>
              ${evalRows}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="4" style="text-align:right;padding-right:5mm;">소계 (70점 만점)</td>
                <td style="color:#16a34a;font-size:13px;">${selfTotal.toFixed(1)}</td>
              </tr>
            </tfoot>
          </table>

          <div class="comment-section">
            <div class="comment-title">종합 의견</div>
            <div class="comment-box">${finalComment || "(작성된 의견 없음)"}</div>
          </div>

          <div class="summary-box">
            <span class="label">본인 평가 합계</span>
            <span class="score">${selfTotal.toFixed(1)} <span class="max">/ 70점</span></span>
          </div>

          <div class="signature-section">
            <div class="signature-date">평가일: ${today}</div>
            <div class="signature-box">
              <div class="role">피평가자</div>
              <div class="line"></div>
              <div class="name">${userName} (인)</div>
            </div>
            <div class="signature-box">
              <div class="role">평가자</div>
              <div class="line"></div>
              <div class="name">(인)</div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}
