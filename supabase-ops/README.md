# 운영 DB 작업 기록

| 날짜 | 작업 | 결과 |
|---|---|---|
| 2026-12-02 | `00-diagnose-readonly.sql` 진단 | 생성 함수가 사주만 허용, 후기 함수·표 없음, `users.daily_trial_used` 없음 (503 원인 확인) |
| 2026-12-02 | 적용 전 함수 정의·권한 백업 | `98-restore-production-functions-20261202.sql` (운영과 지문 일치 확인) |
| 2026-12-02 | `01-daily-and-reviews.sql` 적용 (운영자 승인) | 성공. 회원 7·잔액 합 5·결과 91·작업 14·결제 0 전후 동일. 후기 API 200 |

되돌리기: `98-restore-production-functions-20261202.sql` 실행 (후기 표와 저장된 결과는 지우지 않음).
