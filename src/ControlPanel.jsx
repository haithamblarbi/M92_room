import { readValidatedStorage } from './storage.js';
import React, { useEffect, useRef, useState } from 'react';
import { Fingerprint, ArrowRight, Check, ChevronDown, CircleHelp, Flag, RotateCcw, Search, Clock3, Disc3, Gamepad2, Image as ImageIcon, Keyboard, Minus, Play, Plus, Save, Sparkles, Trash2, Trophy, Users, Volume2, X, Shield, Fish } from 'lucide-react';
import { THEMES } from './themes.js';
import { games, categories, DEFAULT_CHAIR_PLAYERS, DEFAULT_GUESS_QUESTIONS, DEFAULT_RULES, readStoredArray, getSavedContent } from './catalog.jsx';
import { mountTile } from './motion/tiles.js';
import { FEUD_DEFAULT } from './content.js';
import { TRUTH_QUESTIONS, MINORITY_QUESTIONS } from './stages/crowd-content.js';
import { DECODE_KEY, WORDS_KEY, loadDecodeWords, loadWordRounds } from './content-bank.js';
import { DecodeManager, WordsManager } from './panel-content.jsx';
import { Leaders } from './panel-leaders.jsx';

const MANAGERS = { roulette: 'خيارات العجلة', chairs: 'قائمة اللاعبين', guess: 'بنك الأسئلة', feud: 'الأسئلة والإجابات', truefalse: 'بنك العبارات', minority: 'أسئلة الخيارين', decode: 'كلمات الشيفرة', words: 'جولات الكلمات' };
const LEADERS = '_leaders';
const DEFAULT_COLOR = '#28e0b0';
const readBank = (key, fallback) => { const list = readValidatedStorage(key, null, 'array'); return list?.length ? list : fallback; };

function ControlPanel({ onBack, onOpenGame, onPasskey, initialGame = 'feud' }) {
  const [selected, setSelected] = useState(initialGame);
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState(null);
  const savedTimer = useRef(null);
  useEffect(() => () => clearTimeout(savedTimer.current), []);
  /** كل حفظ يمر من هنا ليظهر للمستخدم أنه تم، أو أنه تعذّر */
  const write = (key, value) => {
    let ok = true;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { ok = false; }
    setSaved({ ok, at: Date.now() });
    clearTimeout(savedTimer.current); savedTimer.current = setTimeout(() => setSaved(null), ok ? 1600 : 5000);
  };
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState({ settings: true, content: true, look: false, copy: false });
  const [confirmReset, setConfirmReset] = useState(false);
  const [decodeWords, setDecodeWords] = useState(loadDecodeWords);
  const [wordRounds, setWordRounds] = useState(loadWordRounds);
  const [truth, setTruth] = useState(() => readBank('m92_truefalse_questions', TRUTH_QUESTIONS));
  const [truthDraft, setTruthDraft] = useState({ q: '', a: true });
  const [pairs, setPairs] = useState(() => readBank('m92_minority_questions', MINORITY_QUESTIONS));
  const [pairDraft, setPairDraft] = useState({ q: '', one: '', two: '' });
  const [themeColor, setThemeColor] = useState(() => { try { return readValidatedStorage('m92_game_themes', {}, 'theme-map')[initialGame] || '#28e0b0'; } catch { return '#28e0b0'; } });
  const [designStyle, setDesignStyle] = useState(() => { try { return readValidatedStorage('m92_game_designs', {}, 'design-map')[initialGame] || 'signature'; } catch { return 'signature'; } });
  const [paper, setPaper] = useState(() => document.documentElement.dataset.paper || 'night');
  const [gameOptions, setGameOptions] = useState(() => { try { return readValidatedStorage('m92_game_options', {}, 'object'); } catch { return {}; } });
  const [rouletteItems, setRouletteItems] = useState(() => { try { return readValidatedStorage('m92_roulette_items', ['Nawaf','Rakan','M7md','Layan'], 'string-array'); } catch { return ['Nawaf','Rakan','M7md','Layan']; } });
  const [newRouletteItem, setNewRouletteItem] = useState('');
  const [chairPlayers, setChairPlayers] = useState(() => readStoredArray('m92_chairs_players', DEFAULT_CHAIR_PLAYERS));
  const [newChairPlayer, setNewChairPlayer] = useState('');
  const [guessQuestions, setGuessQuestions] = useState(() => { const saved=readStoredArray('m92-guess-questions', DEFAULT_GUESS_QUESTIONS); return saved.length?saved:DEFAULT_GUESS_QUESTIONS; });
  const [guessDraft, setGuessDraft] = useState({q:'',a:'',h:''});
  const [cover, setCover] = useState(() => { try { return readValidatedStorage('m92_game_covers', {}, 'cover-map'); } catch { return {}; } });
  const [content, setContent] = useState(() => getSavedContent());
  const defaultFeudQuestions = FEUD_DEFAULT;
  const [questions, setQuestions] = useState(() => {
    try { return readValidatedStorage('m92_feud_questions', null, 'array') || defaultFeudQuestions; } catch { return defaultFeudQuestions; }
  });
  const [draft, setDraft] = useState({q:'', answer:'', points:10});
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [pointDrafts, setPointDrafts] = useState({});
  const current = games.find(g=>g.id===selected) || games[0];
  const gameConfig = gameOptions[selected] || {};
  const updateGameOption = (key, value) => { const next={...gameOptions,[selected]:{...gameConfig,[key]:value}}; setGameOptions(next); write('m92_game_options', next); };
  const themePresets = [{id:'mint',name:'M92',color:'#28e0b0'},{id:'gold',name:'ذهبي',color:'#e9bd68'},{id:'ocean',name:'محيطي',color:'#72bfff'},{id:'violet',name:'بنفسجي',color:'#b69aff'},{id:'rose',name:'وردي',color:'#ff9fbd'}];
  const saveQuestions = (next) => { setQuestions(next); write('m92_feud_questions', next); };
  const saveGuessQuestions = (next) => { setGuessQuestions(next); write('m92-guess-questions', next); };
  const saveChairPlayers = (next) => { setChairPlayers(next); write('m92_chairs_players', next); };
  const addChairPlayer = () => {
    const name=newChairPlayer.trim();
    if(!name) return;
    if(chairPlayers.some(p=>p.toLowerCase()===name.toLowerCase())) { setNotice('هذا اللاعب موجود بالفعل.'); return; }
    const limit=playerCap(gameConfig.cap);
    if(chairPlayers.length>=limit) { setNotice(`وصلت إلى الحد المحدد: ${limit} لاعب.`); return; }
    saveChairPlayers([...chairPlayers,name]); setNewChairPlayer(''); setNotice('');
  };
  const saveCover = (data) => { const next={...cover,[selected]:data}; if(!data) delete next[selected]; setCover(next); write('m92_game_covers', next); };
  const saveTheme = (value) => { setThemeColor(value); write('m92_game_themes', { ...readValidatedStorage('m92_game_themes', {}, 'theme-map'), [selected]: value }); };
  const saveDesign = (value) => { setDesignStyle(value); write('m92_game_designs', { ...readValidatedStorage('m92_game_designs', {}, 'design-map'), [selected]: value }); };
  const saveDecodeWords = next => { setDecodeWords(next); write(DECODE_KEY, next); };
  const saveWordRounds = next => { setWordRounds(next); write(WORDS_KEY, next); };
  const saveTruth = next => { setTruth(next); write('m92_truefalse_questions', next); };
  const savePairs = next => { setPairs(next); write('m92_minority_questions', next); };
  const addTruth = () => { const q = truthDraft.q.trim(); if (!q) return; saveTruth([...truth, { q, a: truthDraft.a }]); setTruthDraft({ q: '', a: truthDraft.a }); };
  const addPair = () => { const q = pairDraft.q.trim(), one = pairDraft.one.trim(), two = pairDraft.two.trim(); if (!q || !one || !two) return; savePairs([...pairs, { q, one, two }]); setPairDraft({ q: '', one: '', two: '' }); };
  const removeFrom = (list, save, index) => { if (list.length <= 1) { setNotice('يجب الاحتفاظ بسؤال واحد على الأقل.'); return; } save(list.filter((_, i) => i !== index)); };
  /** يرجع إعدادات اللعبة ومظهرها ونصوصها للأصل، ولا يمس الأسئلة والأسماء */
  const resetGame = () => {
    const drop = (key, map) => { const next = { ...map }; delete next[selected]; write(key, next); return next; };
    setGameOptions(drop('m92_game_options', gameOptions));
    setContent(drop('m92_game_content', content));
    setCover(drop('m92_game_covers', cover));
    drop('m92_game_themes', readValidatedStorage('m92_game_themes', {}, 'theme-map')); setThemeColor(DEFAULT_COLOR);
    drop('m92_game_designs', readValidatedStorage('m92_game_designs', {}, 'design-map')); setDesignStyle('signature');
    setConfirmReset(false);
  };
  const savePaper = value => { setPaper(value); window.dispatchEvent(new CustomEvent('m92:paper',{detail:value})); };
  const availableDesigns = [['signature','الأساسي','اللعبة مع لوحة المضيف والنتائج'],['broadcast','مسرح البث','تفتح اللعبة مباشرة بوضع البث'],['minimal','تركيز','النتائج والقوانين مطويّة']];
  useEffect(() => {
    try {
      const savedFeud=readValidatedStorage('m92_feud_questions', null, 'array');
      setQuestions(Array.isArray(savedFeud) && savedFeud.length ? savedFeud : defaultFeudQuestions);
      {const savedGuess=readStoredArray('m92-guess-questions', DEFAULT_GUESS_QUESTIONS);setGuessQuestions(savedGuess.length?savedGuess:DEFAULT_GUESS_QUESTIONS);}
      setChairPlayers(readStoredArray('m92_chairs_players', DEFAULT_CHAIR_PLAYERS));
      setDraft({q:'',answer:'',points:10}); setGuessDraft({q:'',a:'',h:''}); setAnswerDrafts({}); setPointDrafts({}); setNewChairPlayer(''); setTruthDraft({ q: '', a: true }); setPairDraft({ q: '', one: '', two: '' });
      setTruth(readBank('m92_truefalse_questions', TRUTH_QUESTIONS)); setPairs(readBank('m92_minority_questions', MINORITY_QUESTIONS));
      const saved=readValidatedStorage('m92_game_themes', {}, 'theme-map');
      const designs=readValidatedStorage('m92_game_designs', {}, 'design-map');
      setThemeColor(saved[selected] || '#28e0b0');
      setDesignStyle(['broadcast','minimal'].includes(designs[selected]) ? designs[selected] : 'signature');
    } catch {}
  }, [selected]);
  const addRouletteItem = () => { const value=newRouletteItem.trim(); if(!value) return; if(rouletteItems.includes(value)) { setNotice('هذا الخيار موجود بالفعل.'); return; } const next=[...rouletteItems,value]; setRouletteItems(next); setNewRouletteItem(''); write('m92_roulette_items', next); };
  const removeRouletteItem = (index) => { const next=rouletteItems.filter((_,i)=>i!==index); setRouletteItems(next); write('m92_roulette_items', next); };
  const currentContent = content[selected] || { description: current.description, rules: DEFAULT_RULES[selected] || 'أضف قوانين اللعبة من لوحة التحكم.' };
  const saveContent = (field, value) => { const next={...content,[selected]:{...currentContent,[field]:value}}; setContent(next); write('m92_game_content', next); };
  const uploadCover = (file) => {
    if(!file) return;
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)) return;
    const reader=new FileReader();
    reader.onload=()=>{
      const image=new Image();
      image.onload=()=>{
        const max=1500, scale=Math.min(1,max/Math.max(image.width,image.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(image.width*scale)); canvas.height=Math.max(1,Math.round(image.height*scale));
        const ctx=canvas.getContext('2d'); ctx.fillStyle='#080d0b'; ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        saveCover(canvas.toDataURL('image/webp',.82));
      };
      image.onerror=()=>setNotice('تعذر قراءة الصورة. جرّب PNG أو JPG أو WebP.');
      image.src=reader.result;
    };
    reader.readAsDataURL(file);
  };
  const addQuestion = () => { if(!draft.q.trim() || !draft.answer.trim()) return; saveQuestions([...questions,{q:draft.q.trim(),answers:[[draft.answer.trim(),Number(draft.points)||0]]}]); setDraft({q:'',answer:'',points:10}); };
  const addGuessQuestion = () => {
    if(!guessDraft.q.trim() || !guessDraft.a.trim()) return;
    saveGuessQuestions([...guessQuestions,{q:guessDraft.q.trim(),a:guessDraft.a.trim(),h:guessDraft.h.trim()}]);
    setGuessDraft({q:'',a:'',h:''});
  };
  const addAnswer = (qi) => { const answer=(answerDrafts[qi]||'').trim(); if(!answer) return; const points=Number(pointDrafts[qi] ?? 10)||0; const next=questions.map((q,i)=>i===qi?{...q,answers:[...(q.answers||[]),[answer,points]]}:q); saveQuestions(next); setAnswerDrafts(v=>({...v,[qi]:''})); setPointDrafts(v=>({...v,[qi]:10})); };
  const deleteQuestion = (qi) => { if(questions.length<=1){ setNotice('يجب الاحتفاظ بسؤال واحد على الأقل.'); return; } saveQuestions(questions.filter((_,i)=>i!==qi)); };
  const hasContentManager = Boolean(MANAGERS[selected]);
  const limit = playerCap(gameConfig.cap);
  const counts = { roulette: [rouletteItems.length, 'خيار', 2], chairs: [chairPlayers.length, 'لاعب', 3], guess: [guessQuestions.length, 'سؤال', 1], feud: [questions.length, 'سؤال', 1], truefalse: [truth.length, 'عبارة', 1], minority: [pairs.length, 'سؤال', 1], decode: [decodeWords.length, 'كلمة', 1], words: [wordRounds.length, 'جولة', 1] }[selected];
  const ready = !counts || counts[0] >= counts[2];
  const pick = id => { setSelected(id); setNotice(''); setConfirmReset(false); setOpen({ settings: true, content: true, look: false, copy: false }); window.scrollTo({ top: 0 }); };
  const matches = games.filter(g => `${g.title} ${g.category}`.toLowerCase().includes(search.trim().toLowerCase()));
  const groups = categories.slice(1).map(name => [name, matches.filter(g => g.category === name)]).filter(([, list]) => list.length);

  const select = (key, fallback, list, title, hint, Icon) => <Setting icon={Icon} title={title} hint={hint}><Choice label={title} value={gameConfig[key] || fallback} onChange={v => updateGameOption(key, v)} options={list} /></Setting>;
  const toggle = (label, on, flip, title, hint, Icon) => <Setting icon={Icon} title={title} hint={hint}><button type="button" aria-label={label} aria-pressed={on} className={on ? 'toggle on' : 'toggle'} onClick={flip}><i /></button></Setting>;
  const stepper = (key, fallback, min, max, title, hint, Icon) => { const value = Number(gameConfig[key] ?? fallback); const set = v => updateGameOption(key, String(Math.max(min, Math.min(max, v)))); return <Setting icon={Icon} title={title} hint={hint}><div className="stepper" dir="ltr"><button type="button" aria-label={`إنقاص ${title}`} disabled={value <= min} onClick={() => set(value - 1)}><Minus size={15} /></button><input aria-label={title} type="number" min={min} max={max} value={value} onChange={e => set(Number(e.target.value) || min)} /><button type="button" aria-label={`زيادة ${title}`} disabled={value >= max} onClick={() => set(value + 1)}><Plus size={15} /></button></div></Setting>; };
  const seconds = list => list.map(v => ({ value: String(v), label: `${v} ث` }));
  const roster = (items, value, setValue, add, remove, placeholder, addLabel) => <>
    <div className="compose"><input value={value} onChange={e => { setValue(e.target.value); setNotice(''); }} onKeyDown={e => e.key === 'Enter' && add()} placeholder={placeholder} aria-label={placeholder} /><button className="primary-btn" onClick={add} disabled={!value.trim()}><Plus size={15} /> {addLabel}</button></div>
    <ol className="chip-list">{items.slice(0, 200).map((item, i) => <li key={`${item}-${i}`} className={selected === 'chairs' && i >= limit ? 'over' : ''}><span>{i + 1}</span><bdi>{item}</bdi><button type="button" aria-label={`حذف ${item}`} onClick={() => remove(i)}><X size={13} /></button></li>)}{items.length > 200 && <li><span>…</span><bdi>و{items.length - 200} غيرهم</bdi></li>}</ol>
  </>;

  const rounds = select('rounds', '12', [8, 12, 20, 30].map(v => ({ value: String(v), label: String(v) })), 'أقصى عدد للجولات', 'بعدها يفوز الأسرع إجابةً بين الباقين.', Trophy);
  const answerTime = <>{select('duration', '15', seconds([10, 15, 20, 30]), 'وقت الإجابة', 'المدة المتاحة لكل سؤال.', Clock3)}{rounds}</>;
  const settings = {
    truefalse: answerTime,
    minority: answerTime,
    race: select('length', '30', [{ value: '15', label: 'قصير' }, { value: '30', label: 'متوسط' }, { value: '50', label: 'طويل' }], 'طول المضمار', 'عدد الخطوات حتى خط النهاية: 15 أو 30 أو 50.', Flag),
    roulette: <>{select('mode', 'random', [{ value: 'random', label: 'اختيار عشوائي' }, { value: 'eliminate', label: 'استبعاد الفائز' }], 'طريقة الاختيار', 'اختيار عشوائي أو استبعاد الفائز بعد كل دورة.', Disc3)}{stepper('spin', 8, 3, 60, 'مدة الدوران (بالثواني)', 'أبطئ العجلة بزيادة الرقم أو أسرعها بإنقاصه، من 3 إلى 60 ثانية.', Clock3)}</>,
    chairs: <>{toggle('تبديل موسيقى الكراسي', gameConfig.musicEnabled !== false, () => updateGameOption('musicEnabled', gameConfig.musicEnabled === false), 'موسيقى الكراسي', 'تشغيل الموسيقى أثناء دوران الجولة.', Volume2)}{select('musicDuration', '5', seconds([3, 5, 8, 10]), 'مدة الموسيقى', 'متوسط الوقت؛ يتغير عشوائيًا ±40% كل جولة.', Clock3)}{select('cap', '0', [{ value: '0', label: 'مفتوح' }, { value: '30', label: '30' }, { value: '100', label: '100' }, { value: '500', label: '500' }, { value: '1000', label: '1000' }], 'الحد الأعلى للاعبين', `مهما كان العدد لا تتجاوز اللعبة ${MAX_ROUNDS} جولات.`, Users)}</>,
    typing: <>{select('duration', '30', seconds([15, 30, 60]), 'وقت التحدي', 'مدة استقبال الإجابات في كل جولة.', Clock3)}{select('language', 'both', [{ value: 'both', label: 'عربي وإنجليزي' }, { value: 'ar', label: 'العربية' }, { value: 'en', label: 'الإنجليزية' }], 'لغة التحدي', 'مصدر الكلمات والأرقام.', Keyboard)}{select('rounds', '5', [3, 5, 10].map(v => ({ value: String(v), label: `${v} جولات` })), 'عدد الجولات', 'طول المسابقة قبل إعلان الفائز.', Trophy)}</>,
    guess: stepper('points', 1, 0, 100, 'نقاط الإجابة الصحيحة', 'تُضاف إلى رصيد أول من يجيب.', Trophy),
    capitals: stepper('points', 1, 0, 100, 'نقاط الإجابة الصحيحة', 'قيمة الفوز بكل دولة.', Trophy),
    words: select('multiplier', '1', [{ value: '1', label: 'عادي ×1' }, { value: '2', label: 'مضاعف ×2' }], 'مضاعف النقاط', 'يضاعف قيمة كل كلمة صحيحة (الأطول أعلى).', Trophy),
    drawguess: <>{select('duration', '90', seconds([60, 90, 120]), 'مدة الرسم', 'الوقت المتاح لتخمين الكلمة.', Clock3)}{select('language', 'ar', [{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'الإنجليزية' }, { value: 'mix', label: 'مختلطة' }], 'لغة الكلمات', 'لغة الكلمة السرية.', Keyboard)}{toggle('تبديل التلميحات', gameConfig.hints !== false, () => updateGameOption('hints', gameConfig.hints === false), 'التلميحات التلقائية', 'كشف بعض الحروف مع مرور الوقت.', Sparkles)}{select('maxWinners', '5', [1, 3, 5, 10].map(v => ({ value: String(v), label: String(v) })), 'عدد الفائزين في الجولة', 'عدد من يمكنهم تخمين الكلمة قبل كشفها.', Users)}</>,
    decode: select('duration', '20', seconds([15, 20, 30, 45]), 'وقت فك الشيفرة', 'مدة كل كلمة قبل كشف الإجابة.', Clock3),
    bomb: select('duration', '20', seconds([10, 20, 30, 45]), 'وقت القنبلة', 'العد التنازلي قبل الانفجار.', Clock3),
    protection: select('attack', '2.4', [{ value: '1.6', label: 'سريع' }, { value: '2.4', label: 'متوسط' }, { value: '3.5', label: 'هادئ' }], 'سرعة الهجوم', 'الفاصل الأول بين الهجمات؛ ثم تتسارع.', Shield),
    fishing: select('fish', '6', [4, 6, 8].map(v => ({ value: String(v), label: `${v} أسماك` })), 'عدد الأسماك', 'عدد الخيارات في ساحة الصيد.', Fish),
    'm92-round': <Setting icon={Gamepad2} title="ترتيب المراحل" hint="المراحل السبع مدمجة داخل جولة واحدة."><strong className="setting-value">7 مراحل</strong></Setting>,
    maze: null,
    feud: <>
      <Setting icon={Users} title="اسم الفريق الأول" hint="يظهر في لوحة النتائج."><input className="team-input" type="text" aria-label="اسم الفريق الأول" maxLength="18" value={gameConfig.teamA ?? 'Majah92'} onChange={e => updateGameOption('teamA', e.target.value)} /></Setting>
      <Setting icon={Users} title="اسم الفريق الثاني" hint="الفريق المنافس."><input className="team-input" type="text" aria-label="اسم الفريق الثاني" maxLength="18" value={gameConfig.teamB ?? 'المنافسون'} onChange={e => updateGameOption('teamB', e.target.value)} /></Setting>
      {select('strikes', '3', [1, 2, 3, 4].map(v => ({ value: String(v), label: String(v) })), 'عدد الأخطاء المسموحة', 'قبل انتقال الدور للفريق الآخر.', X)}
      {toggle('مضاعفة النقاط', !!gameConfig.double, () => updateGameOption('double', !gameConfig.double), 'مضاعفة نقاط الجولة', 'تفعيل جولة النقاط المضاعفة.', Trophy)}
    </>
  }[selected];

  const manager = selected === 'roulette' ? <>
      <PanelHead title="خيارات عجلة الروليت" hint="أسماء المشاركين أو الخيارات التي تظهر على العجلة." />
      {roster(rouletteItems, newRouletteItem, setNewRouletteItem, addRouletteItem, removeRouletteItem, 'اسم أو خيار جديد', 'إضافة')}
    </> : selected === 'chairs' ? <>
      <PanelHead title="المشاركون المبدئيون" hint={`تُحمّل هذه الأسماء في ساحة الكراسي، ويمكن للمشاهدين الانضمام أيضًا. الحد: ${limit === HARD_CAP ? 'مفتوح' : `${limit} لاعب`}.`} />
      {roster(chairPlayers, newChairPlayer, setNewChairPlayer, addChairPlayer, i => saveChairPlayers(chairPlayers.filter((_, j) => j !== i)), 'اسم المشارك', 'إضافة')}
      {chairPlayers.length > limit && <p className="roster-warning">القائمة أطول من الحد؛ ستستخدم الجولة أول {limit} اسمًا فقط. احذف الزائد أو ارفع الحد من الإعدادات.</p>}
    </> : selected === 'guess' ? <>
      <PanelHead title="بنك أسئلة خمنها" hint="هذه الأسئلة هي التي ستظهر في اللعبة. افصل الإجابات البديلة بعلامة |." />
      <div className="compose"><input value={guessDraft.q} onChange={e => setGuessDraft(v => ({ ...v, q: e.target.value }))} placeholder="نص السؤال" aria-label="نص السؤال" /><input value={guessDraft.a} onChange={e => setGuessDraft(v => ({ ...v, a: e.target.value }))} placeholder="الإجابة الصحيحة أو البدائل" aria-label="الإجابة الصحيحة" /><input value={guessDraft.h} onChange={e => setGuessDraft(v => ({ ...v, h: e.target.value }))} placeholder="تلميح اختياري" aria-label="تلميح اختياري" /><button className="primary-btn" onClick={addGuessQuestion} disabled={!guessDraft.q.trim() || !guessDraft.a.trim()}><Plus size={15} /> إضافة السؤال</button></div>
      <ol className="question-list">{guessQuestions.map((item, qi) => <li className="question-row" key={`${item.q}-${qi}`}><span className="q-no">{qi + 1}</span><div><b>{item.q}</b><small>الإجابة: <bdi>{item.a}</bdi>{item.h && <> · التلميح: <bdi>{item.h}</bdi></>}</small></div><button type="button" className="icon-btn" aria-label={`حذف السؤال ${qi + 1}`} onClick={() => { if (guessQuestions.length <= 1) { setNotice('يجب الاحتفاظ بسؤال واحد على الأقل.'); return; } saveGuessQuestions(guessQuestions.filter((_, i) => i !== qi)); }}><Trash2 size={14} /></button></li>)}</ol>
    </> : selected === 'feud' ? <>
      <PanelHead title="أسئلة وإجابات M92 فيود" hint="لكل إجابة نقاطها، وتُكشف عند إرسالها مسبوقة بعلامة !. افصل الصيغ البديلة بعلامة |." />
      <div className="compose"><input value={draft.q} onChange={e => setDraft({ ...draft, q: e.target.value })} placeholder="نص سؤال جديد" aria-label="نص سؤال جديد" /><input value={draft.answer} onChange={e => setDraft({ ...draft, answer: e.target.value })} placeholder="أول إجابة" aria-label="أول إجابة" /><input type="number" min="0" aria-label="النقاط" value={draft.points} onChange={e => setDraft({ ...draft, points: e.target.value })} /><button className="primary-btn" onClick={addQuestion} disabled={!draft.q.trim() || !draft.answer.trim()}><Save size={15} /> حفظ السؤال</button></div>
      <div className="question-list">{questions.map((item, qi) => { const max = Math.max(1, ...(item.answers || []).map(a => Number(a[1]) || 0)); return <details className="question-fold" key={qi} open={qi === 0 || undefined}>
        <summary><span className="q-no">{qi + 1}</span><b>{item.q}</b><small>{(item.answers || []).length} إجابات</small><ChevronDown size={16} /></summary>
        <div className="answer-list">{(item.answers || []).map(([a, p], i) => <div className="answer-row" key={i} style={{ '--w': (Number(p) || 0) / max }}><b>{a}</b><strong>{p}</strong><button type="button" aria-label={`حذف ${a}`} onClick={() => saveQuestions(questions.map((q, j) => (j === qi ? { ...q, answers: q.answers.filter((_, k) => k !== i) } : q)))}><X size={13} /></button></div>)}</div>
        <div className="compose inline"><input value={answerDrafts[qi] || ''} onChange={e => setAnswerDrafts(v => ({ ...v, [qi]: e.target.value }))} onKeyDown={e => e.key === 'Enter' && addAnswer(qi)} placeholder="إجابة جديدة" aria-label="إجابة جديدة" /><input aria-label="نقاط الإجابة" type="number" min="0" value={pointDrafts[qi] ?? 10} onChange={e => setPointDrafts(v => ({ ...v, [qi]: e.target.value }))} /><button className="outline-btn" onClick={() => addAnswer(qi)} disabled={!(answerDrafts[qi] || '').trim()}><Plus size={14} /> إضافة</button><button className="outline-btn danger" onClick={() => deleteQuestion(qi)}><Trash2 size={14} /> حذف السؤال</button></div>
      </details>; })}</div>
    </> : selected === 'truefalse' ? <>
      <PanelHead title="بنك العبارات" hint="اكتب العبارة وحدد هل هي صحيحة أم خاطئة." />
      <div className="compose"><input value={truthDraft.q} onChange={e => setTruthDraft({ ...truthDraft, q: e.target.value })} onKeyDown={e => e.key === 'Enter' && addTruth()} placeholder="عبارة جديدة" aria-label="عبارة جديدة" /><Choice label="الإجابة" value={truthDraft.a ? 'yes' : 'no'} onChange={v => setTruthDraft({ ...truthDraft, a: v === 'yes' })} options={[{ value: 'yes', label: 'صح' }, { value: 'no', label: 'خطأ' }]} /><button className="primary-btn" onClick={addTruth} disabled={!truthDraft.q.trim()}><Plus size={15} /> إضافة</button></div>
      <ol className="question-list scroll">{truth.map((item, i) => <li className="question-row" key={`${item.q}-${i}`}><span className="q-no">{i + 1}</span><div><b>{item.q}</b><small>{item.a ? 'صح' : 'خطأ'}</small></div><button type="button" className="icon-btn" aria-label={`حذف العبارة ${i + 1}`} onClick={() => removeFrom(truth, saveTruth, i)}><Trash2 size={14} /></button></li>)}</ol>
    </> : selected === 'minority' ? <>
      <PanelHead title="أسئلة الخيارين" hint="سؤال وخياران، ويكتب اللاعب 1 أو 2." />
      <div className="compose">{[['q', 'السؤال'], ['one', 'الخيار 1'], ['two', 'الخيار 2']].map(([k, label]) => <input key={k} value={pairDraft[k]} onChange={e => setPairDraft({ ...pairDraft, [k]: e.target.value })} onKeyDown={e => e.key === 'Enter' && addPair()} placeholder={label} aria-label={label} />)}<button className="primary-btn" onClick={addPair} disabled={!pairDraft.q.trim() || !pairDraft.one.trim() || !pairDraft.two.trim()}><Plus size={15} /> إضافة</button></div>
      <ol className="question-list scroll">{pairs.map((item, i) => <li className="question-row" key={`${item.q}-${i}`}><span className="q-no">{i + 1}</span><div><b>{item.q}</b><small>1: <bdi>{item.one}</bdi> · 2: <bdi>{item.two}</bdi></small></div><button type="button" className="icon-btn" aria-label={`حذف السؤال ${i + 1}`} onClick={() => removeFrom(pairs, savePairs, i)}><Trash2 size={14} /></button></li>)}</ol>
    </> : selected === 'decode' ? <DecodeManager words={decodeWords} save={saveDecodeWords} warn={setNotice} />
    : selected === 'words' ? <WordsManager rounds={wordRounds} save={saveWordRounds} warn={setNotice} />
    : null;

  const HeadIcon = current.icon;
  const section = (id, title, summary, body) => <section className={`panel-section ${open[id] ? 'open' : ''}`} key={`${selected}-${id}`}>
    <button type="button" className="section-head" aria-expanded={open[id]} onClick={() => setOpen({ ...open, [id]: !open[id] })}><h2>{title}</h2><small>{summary}</small><ChevronDown size={18} aria-hidden="true" /></button>
    {open[id] && <div className="section-body">{body}</div>}
  </section>;

  return <main className="control-page">
    <aside className="control-side">
      <div className="side-top">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="العودة" title="العودة"><ArrowRight size={17} /></button>
        <h1>لوحة التحكم</h1>
        {onPasskey && <button type="button" className="icon-btn" onClick={onPasskey} aria-label="ربط مفتاح المرور" title="ربط مفتاح المرور بهذا الجهاز"><Fingerprint size={17} /></button>}
      </div>
      <label className="game-picker">اللعبة<select value={selected} onChange={e => pick(e.target.value)}><option value={LEADERS}>🏆 المتصدرون</option>{categories.slice(1).map(name => <optgroup key={name} label={name}>{games.filter(g => g.category === name).map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</optgroup>)}</select></label>
      <label className="side-search"><Search size={15} aria-hidden="true" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث عن لعبة" aria-label="ابحث في لوحة التحكم" /></label>
      <button type="button" className="side-game side-leaders" aria-current={selected === LEADERS ? 'true' : undefined} onClick={() => pick(LEADERS)}><Trophy size={17} aria-hidden="true" /><span>المتصدرون</span></button>
      <nav className="side-games" aria-label="اختر اللعبة">
        {groups.map(([name, list]) => <div key={name}><h3>{name}</h3>{list.map(g => { const GIcon = g.icon; return <button type="button" key={g.id} className="side-game" aria-current={selected === g.id ? 'true' : undefined} onClick={() => pick(g.id)}><GIcon size={17} aria-hidden="true" /><span>{g.title}</span></button>; })}</div>)}
        {!groups.length && <p className="gm-hint">لا توجد لعبة بهذا الاسم.</p>}
      </nav>
      <div className="side-paper"><span>مظهر المنصة</span><Choice label="مظهر المنصة" value={paper} onChange={savePaper} options={THEMES.map(t => ({ value: t.id, label: t.name }))} /></div>
    </aside>

    <div className="control-main" style={{ '--accent': selected === LEADERS ? DEFAULT_COLOR : themeColor || DEFAULT_COLOR }}>
      {selected === LEADERS ? <Leaders write={write} /> : <>
      <header className="game-head">
        <span className="game-head-icon">{cover[selected] ? <img src={cover[selected]} alt="" /> : <HeadIcon size={26} />}</span>
        <div><h2>{current.title}</h2><p className={ready ? 'ok' : 'warn'}>{ready ? <Check size={14} /> : <CircleHelp size={14} />}<span>{counts ? `${counts[0]} ${counts[1]} في المحتوى${ready ? ' — جاهزة' : ` — تحتاج ${counts[2]} على الأقل`}` : 'جاهزة للعب'}</span></p></div>
        <button type="button" className="primary-btn big" onClick={() => onOpenGame(current)}><Play size={16} /> افتح ساحة اللعب</button>
      </header>
      {notice && <p className="console-notice" role="alert">{notice}</p>}
      {section('settings', 'الإعدادات', settings ? 'طريقة اللعب' : 'لا تحتاج إعدادات', <div className="settings-list">{settings || <p className="gm-hint">هذه اللعبة جاهزة ولا تحتاج إلى إعدادات.</p>}</div>)}
      {hasContentManager && section('content', MANAGERS[selected], `${counts[0]} ${counts[1]}`, manager)}
      {section('look', 'المظهر', 'اللون والصورة والتخطيط', <>
        <div className="monitor">{cover[selected] ? <img src={cover[selected]} alt={`صورة لعبة ${current.title}`} /> : <CardPreview key={selected} id={selected} />}</div>
              <h4>اللون</h4>
              <div className="tone-list">{themePresets.map(p => <button type="button" key={p.id} className="tone" aria-pressed={themeColor === p.color} onClick={() => saveTheme(p.color)} style={{ '--c': p.color }}><i>{themeColor === p.color && <Check size={18} />}</i><span>{p.name}</span></button>)}
                <label className="tone custom"><input type="color" value={themeColor} onChange={e => saveTheme(e.target.value)} /><span>لون خاص</span></label></div>
              <h4>صورة البطاقة</h4>
              <div className="compose"><label className="outline-btn upload"><ImageIcon size={16} /> رفع صورة<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => uploadCover(e.target.files?.[0])} /></label>{cover[selected] && <button type="button" className="outline-btn" onClick={() => saveCover('')}><Trash2 size={14} /> إزالة الصورة</button>}</div>
              <h4>تخطيط صفحة اللعبة</h4>
              <div className="design-options">{availableDesigns.map(([id, name, desc]) => <button type="button" key={id} className="design-option" aria-pressed={designStyle === id} onClick={() => saveDesign(id)}><span className={`design-option-art ${id}`}><i /><i /><i /></span><b>{name}</b><small>{desc}</small></button>)}</div>
      </>)}
      {section('copy', 'الشرح والقوانين', 'تظهر في صفحة اللعبة', <>
        <label className="field-label">شرح اللعبة<textarea rows="4" value={currentContent.description} onChange={e => saveContent('description', e.target.value)} /></label>
        <label className="field-label">القوانين<textarea rows="8" value={currentContent.rules} onChange={e => saveContent('rules', e.target.value)} /></label>
      </>)}
      <div className="reset-row">
        {confirmReset ? <><span>سترجع إعدادات «{current.title}» ومظهرها ونصوصها للأصل. الأسئلة والأسماء لا تتغير.</span><button type="button" className="outline-btn danger" onClick={resetGame}>نعم، أرجعها</button><button type="button" className="outline-btn" onClick={() => setConfirmReset(false)}>إلغاء</button></>
          : <button type="button" className="outline-btn" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> إرجاع الإعدادات الأصلية</button>}
      </div>
      </>}
    </div>
    {saved && <div className={`save-toast ${saved.ok ? '' : 'bad'}`} role="status" key={saved.at}>{saved.ok ? <><Check size={15} /> تم الحفظ</> : 'تعذر الحفظ: مساحة المتصفح ممتلئة أو التخزين معطّل'}</div>}
  </main>;
}

function PanelHead({ title, hint }) { return <div className="panel-head"><h3>{title}</h3><p>{hint}</p></div>; }
function Setting({ icon: Icon, title, hint, children }) { return <div className="setting"><span className="setting-icon"><Icon size={18} /></span><div className="setting-text"><b>{title}</b><small>{hint}</small></div><div className="setting-control">{children}</div></div>; }
/** اختيار من خيارات ظاهرة كلها (بدل القوائم المنسدلة) */
function Choice({ label, value, onChange, options }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(o => <button type="button" key={o.value} className={String(o.value) === String(value) ? 'on' : ''} aria-pressed={String(o.value) === String(value)} onClick={() => onChange(o.value)}>{o.label}</button>)}</div>;
}

/** معاينة حيّة لنفس بطاقة اللعبة في الرئيسية */
function CardPreview({id}) {
  const box=useRef(null), svg=useRef(null);
  useEffect(()=>mountTile(svg.current,id,box.current),[id]);
  return <div className="card-stage" ref={box} tabIndex={0}><svg ref={svg} viewBox="0 0 200 140" aria-hidden="true"/></div>;
}

import { MAX_ROUNDS, HARD_CAP, playerCap } from './stages/chairs-rounds.js';
export { ControlPanel };
