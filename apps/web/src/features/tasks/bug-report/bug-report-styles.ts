export const bugReportStyles = `
:root{--ink:#0a211f;--muted:#6a7771;--line:#dde5e0;--report-font:12px;--section-padding:23px}
*{box-sizing:border-box}
body{margin:0;background:#e9eeeb;color:var(--ink);font-family:Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased}
.toolbar{width:794px;margin:24px auto 16px;display:flex;align-items:center;justify-content:space-between;font-size:13px}
button{border:0;background:var(--ink);color:white;border-radius:5px;padding:11px 17px;font:600 11px Arial;cursor:pointer}
button:disabled{opacity:.5;cursor:not-allowed}
#report-warning{max-width:794px;margin:16px auto;color:#963d28;font-size:13px;line-height:1.6}
.page{width:794px;height:1122px;background:white;margin:0 auto 24px;position:relative;box-shadow:0 8px 40px #0a211f0c}
header{height:108px;background:var(--ink);padding:0 56px;display:flex;align-items:center;justify-content:space-between}
header>svg{width:130px;height:auto}
header>span{font-size:10px;color:#bad0c6;text-transform:uppercase;letter-spacing:1.8px}
main{padding:43px 56px 0}
.title-row{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}
h1{font-size:22px;line-height:1.4;margin:0 0 23px;letter-spacing:-.5px;font-weight:600;overflow-wrap:anywhere;flex:1;min-width:0}
.badge{font-size:10px;font-weight:600;background:#f5f6f5;border:1px solid var(--line);border-radius:20px;padding:8px 12px;color:#53635b;white-space:nowrap;margin-top:4px}
.badge.resolved{background:#f0f7f3;border-color:#c4e1d0;color:#327653}
.meta{display:flex;justify-content:space-between;gap:18px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:15px 0;margin:0}
.meta>div{max-width:75%;overflow-wrap:anywhere}
dt{font-size:9px;color:var(--muted);margin-bottom:6px;text-transform:uppercase;letter-spacing:.7px}
dd{font-size:11px;margin:0;font-weight:600}
section{display:grid;grid-template-columns:27px minmax(0,1fr);gap:12px;padding:var(--section-padding) 0;border-bottom:1px solid var(--line);break-inside:avoid}
.section-icon{width:27px;height:27px;color:#438768;display:flex;align-items:center;justify-content:center;background:#f0f7f3;border-radius:6px}
.section-icon svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
h2{font-size:14px;margin:0 0 9px;font-weight:600;letter-spacing:-.2px}
section p{font-size:var(--report-font);line-height:1.8;color:#4a5b53;margin:0;white-space:pre-line;overflow-wrap:anywhere}
.evidence{display:flex;flex-wrap:wrap;gap:25px;margin-top:21px;font-size:10px}
.evidence a{color:#347859;text-decoration:none;border-bottom:1px solid #bfdbc9;padding-bottom:4px}
footer{position:absolute;left:56px;right:56px;bottom:34px;border-top:1px solid var(--line);padding-top:15px;display:flex;justify-content:space-between;font-size:9px;color:var(--muted)}
footer strong{color:var(--ink)}
.print-help{font-size:11px;text-align:center;color:var(--muted);margin:0 auto 25px}
@page{size:A4;margin:0}
@media print{body{background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}.toolbar,.print-help,#report-warning{display:none}.page{width:210mm;height:297mm;margin:0;box-shadow:none}}
@media screen and (max-width:830px){.toolbar{width:auto;margin:20px}.page{margin-left:16px;margin-right:16px}.print-help{width:794px}}
`
