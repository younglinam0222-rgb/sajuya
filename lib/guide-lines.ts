// 네 안내자가 다음 내용을 짧게 안내하는 말. 사주 해석은 하지 않는다.
type Lines = { steps: [string, string, string, string]; origin: string; time: string; action: string; trouble: string }
export const GUIDE_LINES: Record<string, Lines> = {
  baekhalma: { steps: ['그래, 요즘 뭐가 제일 걸려?', '날짜가 틀리면 다 틀려. 천천히 골라.', '말 안 해도 돼. 적으면 그만큼 콕 집어주지.', '자, 이대로 펴보면 되겠지?'],
    origin: '핵심만 먼저 봤지? 이제 왜 그런지 글자부터 보자.', time: '사람은 봤으니 이제 때를 볼 차례야.', action: '다 읽었으면 하나라도 해봐야지.', trouble: '아이고, 펴다가 걸렸네. 네 탓 아니야.' },
  doRyeong: { steps: ['지금 마음에 가장 걸리는 게 뭐야?', '태어난 날부터 차근차근 적어보자.', '원하는 만큼만 알려줘도 괜찮아.', '빠진 게 없는지 같이 볼까?'],
    origin: '근거가 되는 글자부터 짚어볼게.', time: '이번에는 흐름을 이어서 볼게.', action: '이제 오늘 할 수 있는 걸 골라보자.', trouble: '잠깐 막혔어. 다시 해보면 돼.' },
  gumiho: { steps: ['어머, 무슨 일로 왔는지 하나만 말해봐.', '생일은 틀리면 안 돼. 알지?', '비밀은 안 적어도 돼. 적고 싶은 것만.', '이대로 펼쳐볼까?'],
    origin: '어디서 나온 말인지 궁금하지? 글자를 보여줄게.', time: '이제 때를 이야기해볼까?', action: '듣기만 하면 재미없잖아. 하나만 해봐.', trouble: '어머, 이야기가 잠깐 끊겼네.' },
  sinRyeong: { steps: ['허허, 무엇이 마음에 걸리는가?', '태어난 때를 바르게 적어주게.', '말하고 싶은 만큼만 적게나.', '이대로 펼쳐보아도 되겠는가?'],
    origin: '먼저 글자부터 들여다보세.', time: '이제 산 너머 흐름을 보세.', action: '한 걸음이면 족하네.', trouble: '길이 잠시 막혔구먼. 다시 가면 되네.' },
}
export const guideLines = (id: string) => GUIDE_LINES[id] ?? GUIDE_LINES[Object.keys(GUIDE_LINES).find(key => key.toLowerCase() === id.toLowerCase()) ?? 'baekhalma']
