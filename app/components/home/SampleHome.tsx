'use client'
import './home.css'
import './conversion.css'
import './refinement.css'
import './trust.css'
import './premium-home.css'
import '@/app/components/motion/motion.css'
import Dust from '@/app/components/motion/Dust'
import MenuShowcase,{Sunrise} from './MenuShowcase'
import './home-lower.css'
import TrustNote from './TrustNote'
import ConversationBanner from '@/app/components/conversation/ConversationBanner'
import ReviewsPreview from '@/app/components/reviews/ReviewsPreview'
import HeaderAuthActions from './HeaderAuthActions'
import SiteShareBar from './SiteShareBar'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import Link from 'next/link'
import {usePathname,useRouter,useSearchParams} from 'next/navigation'
import {useSession,signIn} from 'next-auth/react'
import Icon from '@/components/palace/Icon'
import YeopjeunShop from '@/app/components/YeopjeunShop'
import {ResultProof,ProductConditions,ServiceFAQ,guideReasons} from './ConversionContent'
import {NYANG_PRICE} from '@/lib/pricing'
import {formatNyang} from '@/lib/nyangDisplay'
import {contentNoticeHref} from '@/lib/safeNextPath'
import {CHAR_IMG,SCENE_IMG,CHARACTERS,BANNERS} from './data'
import TopicPicker from './TopicPicker'
import './scene.css'
import './readable.css'

const subjects=['재물과 직업','타고난 나의 기질','사랑과 관계','인생의 큰 흐름']
function SlideTitle({first,title}:{first:boolean;title:string}){const Tag=first?'h1':'h2';return <Tag className="sg-hero-title">{title.split('\n').map(t=><span key={t}>{t}</span>)}</Tag>}
export default function SampleHome(){
 const [current,setCurrent]=useState(0),[login,setLogin]=useState(false),[shop,setShop]=useState(false),[agreed,setAgreed]=useState(false)
 const [paused,setPaused]=useState(false),[focusPaused,setFocusPaused]=useState(false),[visible,setVisible]=useState(true)
 const [loginTarget,setLoginTarget]=useState("/")
 const [cycle,setCycle]=useState(0),[reduced,setReduced]=useState(true),[hovered,setHovered]=useState(false)
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const motion=()=>setReduced(media.matches);const visibility=()=>setVisible(!document.hidden);motion();visibility();media.addEventListener('change',motion);document.addEventListener('visibilitychange',visibility);return()=>{media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',visibility)}},[])
 const {data:session,status}=useSession();const dialog=useRef<HTMLDialogElement>(null)
 const searchParams=useSearchParams();const router=useRouter();const pathname=usePathname()
 const chargeQuery=searchParams.get('open')==='charge'
 const showShop=shop||(status==='authenticated'&&chargeQuery)
 const playing=!paused&&!reduced&&!hovered&&!focusPaused&&visible&&!login&&!showShop
 const motionOn=!paused&&!reduced&&visible&&!login&&!showShop
 useEffect(()=>{if(!playing)return;const timer=window.setTimeout(()=>setCurrent(c=>(c+1)%BANNERS.length),6000);return()=>window.clearTimeout(timer)},[playing,current,cycle])
 const choose=(index:number)=>{setCurrent(index);setCycle(n=>n+1)}
 const touch=useRef<{x:number;y:number}|null>(null)
 const swipeEnd=(x:number,y:number)=>{const from=touch.current;touch.current=null;if(!from)return;const dx=x-from.x,dy=y-from.y;if(Math.abs(dx)<44||Math.abs(dx)<Math.abs(dy)*1.4)return;choose((current+(dx<0?1:3))%4)}
 const balance=(session?.user as {yeobjeun_balance?:number})?.yeobjeun_balance??0
 useEffect(()=>{if(login)dialog.current?.showModal();else dialog.current?.close()},[login])
 const openLogin=(target="/")=>{setLoginTarget(target);setLogin(true)}
 const charge=()=>status==='authenticated'?setShop(true):openLogin('/?open=charge')
 const closeShop=()=>{
  setShop(false)
  if(!chargeQuery) return
  const next=new URLSearchParams(searchParams.toString())
  next.delete('open')
  const query=next.toString()
  router.replace(query?`${pathname}?${query}`:pathname,{scroll:false})
 }
 return <><div className="direction direction-b" data-motion={motionOn?'on':'off'}>
  <header className="sg-header"><Link href="/" className="sg-brand" aria-label="사주보살 홈">사주보살<span>사주 · 운세</span></Link><div className="sg-header-actions"><Link className="sg-reviews-link" href="/reviews">후기 게시판</Link><HeaderAuthActions onLogin={()=>openLogin()} onCharge={charge}/></div></header>
  <main className="sg-main">
   <section data-autoplay-state={playing?'playing':reduced?'reduced':paused?'paused':focusPaused?'focus':hovered?'hover':!visible?'hidden':'dialog'} className="sg-hero" aria-label="추천 운세" aria-roledescription="캐러셀" onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={e=>{if(!(e.target as HTMLElement).closest('.sg-playback')&&(e.target as HTMLElement).matches(':focus-visible'))setFocusPaused(true)}} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setFocusPaused(false)}}>
    <div className="sg-slides" aria-live="off" onTouchStart={e=>{const t=e.touches[0];touch.current=e.touches.length===1?{x:t.clientX,y:t.clientY}:null}} onTouchEnd={e=>{const t=e.changedTouches[0];swipeEnd(t.clientX,t.clientY)}} onTouchCancel={()=>{touch.current=null}}>{BANNERS.map(slide=>{const guide=CHARACTERS.find(c=>c.id===slide.charId)!;const active=slide.id===current;return <div className={`sg-hero-body ${active?'is-current':''}`} key={slide.id} aria-hidden={!active} inert={!active} style={{'--scene':`url(${SCENE_IMG[slide.charId]})`} as CSSProperties}>
     <div className="sg-hero-copy"><p className="sg-eyebrow"><b>{['사주 풀이 · 현재 무료','사주 풀이 · 현재 무료','사주 풀이 · 현재 무료','일일운세 · 첫 1회 무료'][slide.id]}</b>{guide.name}의 {guide.tag}</p><SlideTitle first={slide.id===0} title={slide.title}/><p className="sg-hero-desc">{slide.desc}</p><Link href={slide.href} className="sg-primary">{slide.cta.replace(' →','')}<Icon name="arrow" size={20}/></Link><p className="sg-hero-price">{['12개 해석 · 현재 전체 무료','두 사람 궁합은 준비 중 · 사주 풀이는 무료','대운 단독 풀이는 준비 중 · 사주 풀이는 무료','계정당 최초 1회 무료'][slide.id]}</p><a className="cv-hero-example" href="#result-preview">결과 예시 먼저 보기</a></div>
     <figure className="sg-hero-portrait"><img src={CHAR_IMG[slide.charId]} alt={guide.name} fetchPriority={slide.id===0?'high':'auto'}/><figcaption>{guide.name}<span>{['재물과 직업','사랑과 관계','인생의 흐름','오늘의 기운'][slide.id]}</span></figcaption></figure>
    </div>})}<div className="mo-fog" aria-hidden="true"/><Dust active={motionOn}/></div>
    <div className="sg-hero-controls"><div className="sg-slide-tabs" aria-label="추천 운세 선택">{BANNERS.map((item,i)=><button key={item.id} aria-label={`${i+1}번 추천: ${item.title.replace('\n',' ')}`} aria-pressed={i===current} onClick={()=>choose(i)}><span>{String(i+1).padStart(2,'0')}</span></button>)}</div><div className="sg-arrows"><button aria-label="이전 배너" onClick={()=>choose((current+3)%4)}><Icon name="left" size={19}/></button><button aria-label="다음 배너" onClick={()=>choose((current+1)%4)}><Icon name="right" size={19}/></button></div></div>
    <div className="sg-autoplay-row"><span><b>{String(current+1).padStart(2,'0')} / {String(BANNERS.length).padStart(2,'0')}</b><span>{reduced?'동작 줄이기 설정 적용':paused?'자동 넘김 멈춤':!playing?'읽는 동안 잠시 멈춤':'6초마다 사진 자동 넘김'}</span></span><button disabled={reduced} className="sg-playback" aria-label={paused?'사진 자동 넘김 시작':'사진 자동 넘김 일시 정지'} onClick={()=>{setPaused(v=>!v);setFocusPaused(false)}}><span aria-hidden="true">{paused?'▷':'Ⅱ'}</span>{paused?'재생':'일시 정지'}</button></div>
   </section>
   {status==='authenticated'&&<aside className="jr-return"><span>내가 받은 이야기</span><h2>저장한 풀이를 이어 읽어보세요</h2><p>완성된 결과는 보관함에서 다시 확인할 수 있어요.</p><Link href="/storage">내 보관함 보기 →</Link></aside>}
   <TopicPicker/>
   <div className="cv-value-strip"><b>한 번의 사주 풀이, 이런 이야기까지</b><ul className="vs">{["핵심 3가지","12편 풀이","인생 전략","질문 답변"].map(x=><li key={x}>{x}</li>)}</ul><small>입력한 사주 정보를 바탕으로 인공지능이 작성하는 해석</small></div>
   <div className="hm-duo"><Link className="hm-daily" href="/daily"><span className="hm-art" aria-hidden="true"><Sunrise/></span><span className="hm-copy"><em className="ms-status on">첫 1회 무료</em><strong>일일운세</strong><b>오늘 하루의 기운을 한 장으로</b><span className="ms-go">오늘 운세 보기</span></span></Link>
   <ConversationBanner/></div>
   <ReviewsPreview/>
   <section className="sg-section sg-guides"><div className="sg-heading"><h2>누구에게 들어볼까요?<span>04</span></h2><Link href="/characters">전체보기<Icon name="arrow" size={16}/></Link></div><div className="sg-guide-grid"><Dust active={motionOn}/>{CHARACTERS.map((c,i)=><Link href={`/characters/${c.id}`} className="sg-guide" key={c.id} style={{'--glow':['#7a5532','#2f5566','#6d3550','#35564a'][i],'--scene':`url(${SCENE_IMG[c.id]})`} as CSSProperties}><div className="sg-guide-image"><img src={CHAR_IMG[c.id]} alt={c.name} loading="lazy"/><span aria-hidden="true">{['財','命','緣','運'][i]}</span></div><div className="sg-guide-copy"><p>{subjects[i]}</p><h3>{c.name}</h3><span className="sg-guide-description">{guideReasons[i]}</span></div></Link>)}</div></section>
   <section className="sg-section sg-menus" aria-labelledby="fortune-menu-title">
    <p className="sg-menu-eyebrow">사주보살 · 운세 안내</p>
    <div className="sg-heading"><h2 id="fortune-menu-title">어떤 풀이를 받아볼까요?</h2><button onClick={charge}>엽전 충전<Icon name="coin" size={17}/></button></div>
    <p className="sg-menu-intro">내 고민에 맞는 풀이를 천천히 골라보세요.</p>
    <MenuShowcase/>
    <ProductConditions/>
   </section>
   <ResultProof/>
   <TrustNote/><ServiceFAQ/>
   <SiteShareBar/>
   <section className="sg-currency"><div><Icon name="coin" size={24}/><b>{formatNyang(1)}</b><span>{NYANG_PRICE.toLocaleString()}원</span></div><p>충전하기 전,<br/>받을 결과부터 확인하세요</p><button onClick={charge}>충전하기<Icon name="arrow" size={18}/></button></section>
   <footer className="sg-footer"><Link className="sg-brand" href="/">사주보살<span>사주 · 운세</span></Link><div className="sg-footer-links"><Link href="/price">이용 안내와 가격</Link><Link href="/terms">이용약관</Link><Link href="/privacy">개인정보처리방침</Link><Link href="/refund">환불정책</Link><a href="mailto:sajuya.help@gmail.com">고객센터</a></div><p>본 서비스는 사주명리학 기반 엔터테인먼트 콘텐츠입니다.<br/>의료·법률·재정 판단을 대체하지 않으며,<br/>만 14세 이상 이용 가능합니다.</p><p>© {new Date().getFullYear()} 사주보살 · sajuya.help@gmail.com</p></footer>
  </main>
  <nav className="sg-bottom" aria-label="주요 메뉴">{[{href:'/',label:'홈',icon:'home'},{href:'/saju',label:'사주',icon:'moon'},{href:'/chat',label:'1:1 대화',icon:'chat'},{href:'/daily',label:'일일운세',icon:'sun'},{href:'/storage',label:'보관함',icon:'book'},{href:'/characters',label:'신령',icon:'eye'}].map(n=><Link key={n.href} href={n.href} aria-current={n.href==='/'?'page':undefined}><Icon name={n.icon} size={22}/><span>{n.label}</span></Link>)}</nav>
  <dialog className="sg-login" ref={dialog} onCancel={()=>setLogin(false)} onClose={()=>setLogin(false)} aria-labelledby="sg-login-title"><button className="sg-close" aria-label="로그인 닫기" onClick={()=>setLogin(false)}>×</button><p>처음 만나는 사주보살</p><h2 id="sg-login-title">일일운세 첫 1회 무료</h2><p>계정당 최초 1회 · 날짜가 바뀌어도 추가 지급되지 않아요.</p><div className="sg-login-options">{['kakao','google','naver'].map((provider,i)=><button key={provider} disabled={!agreed} onClick={()=>void signIn(provider,{callbackUrl:contentNoticeHref(loginTarget)})}>{['카카오','구글','네이버'][i]}로 계속하기</button>)}</div><label><input type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/><span><Link href="/terms">이용약관</Link> 및 <Link href="/privacy">개인정보처리방침</Link>에 동의합니다 (필수)</span></label></dialog>
 </div>{showShop&&<YeopjeunShop onClose={closeShop} currentBalance={balance}/>}</>
}
