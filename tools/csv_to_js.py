#!/usr/bin/env python3
"""data/quiz.csv → js/quiz-data.js 변환 (로컬에서 더블클릭으로 볼 때 필요)
사용법: 과학 폴더에서  python3 tools/csv_to_js.py
"""
import csv, json, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
src, dst = root / "data" / "quiz.csv", root / "js" / "quiz-data.js"
need = ["set","no","planet","name","tag","question","option1","option2","option3","option4","answer","explain"]  # why1~why4(오답 이유)는 선택
with open(src, encoding="utf-8-sig", newline="") as f:
    rows = list(csv.DictReader(f))
missing = [c for c in need if c not in (rows[0].keys() if rows else [])]
if missing: sys.exit(f"열 이름이 없습니다: {missing}")
errors = []
for i, r in enumerate(rows, start=2):
    opts = [r[f"option{k}"] for k in range(1,5) if r[f"option{k}"].strip()]
    if not r["question"].strip(): errors.append(f"{i}행: 질문이 비어 있음")
    if not r["answer"].strip().isdigit() or not 1 <= int(r["answer"]) <= len(opts):
        errors.append(f"{i}행: answer는 1~{len(opts)} 사이 숫자여야 함 (현재 '{r['answer']}')")
if errors: sys.exit("\n".join(errors))
dst.write_text("/* 자동 생성 파일 · 직접 수정하지 마세요 · 원본: data/quiz.csv */\nwindow.QUIZ_RECORDS = "
               + json.dumps(rows, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
print(f"완료: {len(rows)}문제 → {dst.relative_to(root)}")
