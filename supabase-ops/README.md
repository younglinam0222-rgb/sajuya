# 운영 DB 작업 기록

| 날짜 | 작업 | 결과 |
|---|---|---|
| 2026-12-02 | `00-diagnose-readonly.sql` 진단 | 생성 함수가 사주만 허용, 후기 함수·표 없음, `users.daily_trial_used` 없음 (503 원인 확인) |
| 2026-12-02 | 적용 전 함수 정의·권한 백업 | `98-restore-production-functions-20261202.sql` (운영과 지문 일치 확인) |
| 2026-12-02 | `01-daily-and-reviews.sql` 적용 (운영자 승인) | 성공. 회원 7·잔액 합 5·결과 91·작업 14·결제 0 전후 동일. 후기 API 200 |

되돌리기: `98-restore-production-functions-20261202.sql` 실행 (후기 표와 저장된 결과는 지우지 않음).

## 02-product-trials.sql (작성 2026-12-02, 운영 미적용)
- 대운·연도별·궁합·택일을 계정당 상품별 처음 1회 무료로 저장할 수 있게 생성 함수의 허용 상품을 넓히고 `product_trials` 표를 만든다.
- 무료 횟수는 완성된 결과가 저장될 때만 쓰이고, 결과를 지워도 돌아오지 않는다. 엽전·결제·기존 결과는 건드리지 않는다.
- 앱에서 실제로 여는 상품은 `lib/product-status.ts`가 정한다(현재 대운만 열림).
- 되돌리기: `01-daily-and-reviews.sql` 재실행.
- 검사: `tests/production-replica.mjs`(운영 복제 DB), `tests/generation-http.mjs`(실제 Next 서버 + SQL + 가짜 AI).
