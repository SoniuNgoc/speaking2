(() => {
  'use strict';

  const TESTS = window.VSTEP_TESTS || [];
  const EXTRA_TOPIC_BANK = window.EXTRA_TOPIC_BANK || {part1:[], part2:[], part3:[]};
  const TOPIC_BANK = buildCompleteTopicBank();
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const partMeta = [
    {key:'part1', label:'Part 1', name:'Social Interaction', seconds:180, prep:30, targetWords:105},
    {key:'part2', label:'Part 2', name:'Solution Discussion', seconds:240, prep:60, targetWords:115},
    {key:'part3', label:'Part 3', name:'Topic Development', seconds:300, prep:60, targetWords:145}
  ];


  function topicKey(value='') {
    return String(value).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  }
  function canonicalTopicKey(value='') {
    const key=topicKey(value);
    if(['media','reading','books','book reading','reading and media'].includes(key))return 'reading';
    return key;
  }
  function mergeSource(a='',b='') {
    const parts=[...String(a).split(' · '),...String(b).split(' · ')].map(x=>x.trim()).filter(Boolean);
    return [...new Set(parts)].join(' · ');
  }
  function mergeByEnglish(target=[],incoming=[]) {
    const seen=new Set(target.map(x=>topicKey(typeof x==='string'?x:x?.en||'')));
    incoming.forEach(item=>{const obj=typeof item==='string'?{en:item,vi:''}:item;const key=topicKey(obj?.en||'');if(key&&!seen.has(key)){seen.add(key);target.push(obj);}});
    return target;
  }
  function buildCompleteTopicBank() {
    const bank={part1:[],part2:[],part3:[]};
    const index={part1:new Map(),part2:new Map(),part3:new Map()};
    const add=(part,item,keyText)=>{
      const key=canonicalTopicKey(item.bankKey||keyText);
      if(!key)return;
      const existing=index[part].get(key);
      if(existing){
        existing.source=mergeSource(existing.source,item.source);
        if(part==='part1')existing.questions=mergeByEnglish(existing.questions||[],item.questions||[]);
        if(part==='part3'){
          existing.ideas=mergeByEnglish(existing.ideas||[],item.ideas||[]);
          existing.followups=mergeByEnglish(existing.followups||[],item.followups||[]);
        }
        return;
      }
      const clean={...item};delete clean.bankKey;
      bank[part].push(clean);index[part].set(key,clean);
    };

    TESTS.forEach(test=>{
      (test.part1?.topics||[]).forEach(topic=>add('part1',{
        name:topic.en||'Social Interaction',vi:topic.vi||'',bankKey:topic.bankKey||'',
        questions:(topic.questions||[]).map(q=>typeof q==='string'?{en:q,vi:''}:{en:q.en||'',vi:q.vi||''}),
        source:test.review?`Review ${test.review_label||test.id}`:test.official?'Đề mẫu chính thức':`Speaking Test ${test.id}`
      },topic.bankKey||topic.en));

      if(test.part2?.prompt_en)add('part2',{
        name:test.review?`Review ${test.review_label||test.id}`:test.official?'Đề mẫu chính thức':`Speaking Test ${test.id}`,
        vi:test.part2.prompt_vi?'Tình huống lựa chọn phương án':'',
        prompt:test.part2.prompt_en,prompt_vi:test.part2.prompt_vi||'',
        source:test.title||''
      },test.part2.prompt_en);

      if(test.part3?.topic_en)add('part3',{
        name:test.part3.topic_en,vi:test.part3.topic_vi||'',topic:test.part3.topic_en,
        ideas:(test.part3.ideas||[]).map(x=>typeof x==='string'?{en:x,vi:''}:{en:x.en||'',vi:x.vi||''}),
        followups:(test.part3.followups||[]).map(q=>typeof q==='string'?{en:q,vi:''}:{en:q.en||'',vi:q.vi||''}),
        source:test.review?`Review ${test.review_label||test.id}`:test.official?'Đề mẫu chính thức':`Speaking Test ${test.id}`
      },test.part3.topic_en);
    });

    (EXTRA_TOPIC_BANK.part1||[]).forEach(item=>add('part1',{
      ...item,questions:(item.questions||[]).map(q=>typeof q==='string'?{en:q,vi:''}:q),source:'Tài liệu luyện theo chủ đề'
    },item.bankKey||item.name));
    (EXTRA_TOPIC_BANK.part2||[]).forEach(item=>add('part2',{
      ...item,prompt_vi:item.prompt_vi||'',source:'Tài liệu luyện theo chủ đề'
    },item.prompt||item.name));
    (EXTRA_TOPIC_BANK.part3||[]).forEach(item=>add('part3',{
      ...item,ideas:(item.ideas||[]).map(x=>typeof x==='string'?{en:x,vi:''}:x),followups:(item.followups||[]).map(q=>typeof q==='string'?{en:q,vi:''}:q),source:'Tài liệu luyện theo chủ đề'
    },item.topic||item.name));
    return bank;
  }

  const AI_ENDPOINT='/api/review';
  const state = {
    view:'home',
    mode:localStorage.getItem('ngoc-mode') || 'practice',
    selectedTest:null,
    setup:{prep:true, translation:true, startPart:0},
    exam:null,
    report:null,
    topicTab:'part1',
    topicQuery:''
  };

  const grammarRules = [
    {re:/\bi am agree\b/gi, from:'I am agree', to:'I agree', explain:'“Agree” là động từ, không dùng “am” trước agree.'},
    {re:/\bi very (like|enjoy|love)\b/gi, from:'I very like/enjoy/love', to:'I really like/enjoy/love', explain:'“Very” không bổ nghĩa trực tiếp cho động từ; dùng “really”.',fix:(m,v)=>`I really ${v}`},
    {re:/\bpeople is\b/gi, from:'people is', to:'people are', explain:'“People” là danh từ số nhiều nên đi với “are”.'},
    {re:/\bpeople has\b/gi, from:'people has', to:'people have', explain:'“People” là số nhiều nên dùng “have”.'},
    {re:/\b(he|she|it) have\b/gi, from:'he/she/it have', to:'he/she/it has', explain:'Ngôi thứ ba số ít ở hiện tại đơn dùng “has”.',fix:(m,p)=>`${p} has`},
    {re:/\b(he|she|it|this|that) (help|make|provide|give|support|reduce|increase|improve|bring|create|offer|need|want|like)\b/gi, from:'Ngôi thứ ba số ít + động từ nguyên mẫu', to:'Thêm -s/-es vào động từ', explain:'Trong hiện tại đơn, he/she/it/this/that cần động từ thêm -s hoặc -es.',fix:(m,p,v)=>`${p} ${/^(do|go|watch|teach|fix|pass)$/i.test(v)?v+'es':v+'s'}`},
    {re:/\bthere is (many|a lot of|several)\b/gi, from:'there is many…', to:'there are many…', explain:'Danh từ số nhiều đi với “there are”.',fix:(m,q)=>`there are ${q}`},
    {re:/\bthere have\b/gi, from:'there have', to:'there are / there is', explain:'Khi nói “có”, dùng cấu trúc “there is/there are”, không dùng “there have”.'},
    {re:/\bmore (better|easier|faster|cheaper|safer|healthier|happier)\b/gi, from:'more + tính từ so sánh hơn', to:'Bỏ “more”', explain:'Tính từ đã có đuôi so sánh hơn nên không thêm “more”.',fix:(m,a)=>a},
    {re:/\bvery enjoy\b/gi, from:'very enjoy', to:'really enjoy', explain:'“Very” không bổ nghĩa trực tiếp cho động từ; dùng “really enjoy”.'},
    {re:/\bdiscuss about\b/gi, from:'discuss about', to:'discuss', explain:'“Discuss” là ngoại động từ, không cần “about”.'},
    {re:/\badvices\b/gi, from:'advices', to:'advice', explain:'“Advice” là danh từ không đếm được.'},
    {re:/\binformations\b/gi, from:'informations', to:'information', explain:'“Information” là danh từ không đếm được.'},
    {re:/\bequipments\b/gi, from:'equipments', to:'equipment', explain:'“Equipment” thường là danh từ không đếm được.'},
    {re:/\bfurnitures\b/gi, from:'furnitures', to:'furniture', explain:'“Furniture” là danh từ không đếm được.'},
    {re:/\bchildrens\b/gi, from:'childrens', to:'children', explain:'Số nhiều bất quy tắc của “child” là “children”.'},
    {re:/\bhomeworks\b/gi, from:'homeworks', to:'homework', explain:'“Homework” thường là danh từ không đếm được.'},
    {re:/\b(can|could|should|would|must|may|might) to ([a-z]+)\b/gi, from:'modal + to + V', to:'modal + V nguyên mẫu', explain:'Sau can/could/should/must… dùng động từ nguyên mẫu không “to”.',fix:(m,modal,v)=>`${modal} ${v}`},
    {re:/\bdepend of\b/gi, from:'depend of', to:'depend on', explain:'Cụm đúng là “depend on”.'},
    {re:/\binterested on\b/gi, from:'interested on', to:'interested in', explain:'Cụm đúng là “interested in”.'},
    {re:/\bi am interesting in\b/gi, from:'I am interesting in', to:'I am interested in', explain:'Người cảm thấy hứng thú dùng “interested”; “interesting” mô tả sự vật gây hứng thú.'},
    {re:/\bgood in\b/gi, from:'good in', to:'good at', explain:'Khi nói giỏi một kỹ năng hoặc môn học, dùng “good at”.'},
    {re:/\bdifferent with\b/gi, from:'different with', to:'different from', explain:'Cụm thông dụng và an toàn trong bài thi là “different from”.'},
    {re:/\bmarried with\b/gi, from:'married with', to:'married to', explain:'Cụm đúng là “be married to someone”.'},
    {re:/\blisten music\b/gi, from:'listen music', to:'listen to music', explain:'Động từ “listen” cần giới từ “to”.'},
    {re:/\bgo to there\b/gi, from:'go to there', to:'go there', explain:'Không dùng “to” trước trạng từ chỉ nơi chốn “there”.'},
    {re:/\bon my free time\b/gi, from:'on my free time', to:'in my free time', explain:'Cụm đúng là “in my free time”.'},
    {re:/\bin the weekend\b/gi, from:'in the weekend', to:'at the weekend / on weekends', explain:'Dùng “at the weekend” hoặc “on weekends”, không dùng “in the weekend”.'},
    {re:/\baccording to me\b/gi, from:'according to me', to:'in my opinion', explain:'Khi nêu quan điểm cá nhân, dùng “in my opinion” hoặc “from my point of view”.'},
    {re:/\bin my opinion[,]? i think\b/gi, from:'In my opinion, I think…', to:'In my opinion,… / I think…', explain:'Hai cụm cùng chức năng nên chỉ dùng một để tránh lặp.',fix:()=> 'In my opinion'},
    {re:/\bthe reason is because\b/gi, from:'the reason is because', to:'the reason is that', explain:'Cấu trúc gọn và chuẩn hơn là “the reason is that…”.'},
    {re:/\bevery people\b/gi, from:'every people', to:'everyone / every person', explain:'“Every” đi với danh từ số ít; dùng “every person” hoặc “everyone”.'},
    {re:/\beach people\b/gi, from:'each people', to:'each person', explain:'“Each” đi với danh từ số ít.'},
    {re:/\bmake me feel relax\b/gi, from:'make me feel relax', to:'make me feel relaxed', explain:'Sau “feel” cần tính từ “relaxed”, không dùng động từ “relax”.'},
    {re:/\bit is (good|useful|great|ideal|suitable) (choice|idea|option|way|gift|place)\b/gi, from:'it is good choice/idea…', to:'it is a good choice/idea…', explain:'Danh từ đếm được số ít cần mạo từ “a/an”.',fix:(m,a,n)=>`it is a ${a} ${n}`},
    {re:/\bit is best (choice|idea|option|way|gift|place)\b/gi, from:'it is best choice…', to:'it is the best choice…', explain:'Dạng so sánh nhất cần “the”.',fix:(m,n)=>`it is the best ${n}`},
    {re:/\b(i am|he is|she is) (student|teacher|engineer|doctor|soldier|officer)\b/gi, from:'I am student/teacher…', to:'I am a student/teacher…', explain:'Nghề nghiệp hoặc vai trò số ít thường cần mạo từ “a/an”.',fix:(m,p,n)=>`${p} ${/^[aeiou]/i.test(n)?'an':'a'} ${n}`},
    {re:/\bprefer ([^.?!]{1,45}?) than ([^.?!]{1,45}?)(?=[.?!,]|$)/gi, from:'prefer A than B', to:'prefer A to B', explain:'Cấu trúc đúng: “prefer A to B”.',fix:(m,a,b)=>`prefer ${a.trim()} to ${b.trim()}`},
    {re:/\bbecause\b[^.?!]{0,100}\bso\b/gi, from:'Because … so …', to:'Because …, … / …, so …', explain:'Không dùng đồng thời “because” và “so” trong cùng một cấu trúc.',fix:m=>m.replace(/\bso\b/i,'')},
    {re:/\balthough\b[^.?!]{0,100}\bbut\b/gi, from:'Although … but …', to:'Although …, … / …, but …', explain:'Không dùng đồng thời “although” và “but” trong cùng một cấu trúc.',fix:m=>m.replace(/\bbut\b/i,'')}
  ];

  const vocabularyUpgradeMap = {
    good:{to:'beneficial / effective / suitable',note:'Chọn từ theo ngữ cảnh thay vì lặp “good”.'},
    bad:{to:'harmful / unsuitable / negative',note:'Dùng từ cụ thể hơn để nêu bất lợi.'},
    important:{to:'essential / significant / valuable',note:'“Essential” mạnh hơn khi nói điều rất cần thiết.'},
    many:{to:'several / a wide range of / a large number of',note:'Không cần thay mọi lần; chỉ thay khi bị lặp.'},
    help:{to:'support / enable / contribute to',note:'“Enable somebody to do something” là cấu trúc hữu ích.'},
    like:{to:'enjoy / be fond of / be interested in',note:'Dùng linh hoạt để tránh lặp “like”.'},
    thing:{to:'factor / aspect / activity / item',note:'Chọn danh từ cụ thể theo ý đang nói.'},
    things:{to:'factors / aspects / activities / items',note:'Tránh dùng “things” quá chung chung.'},
    people:{to:'individuals / students / residents / visitors',note:'Chọn đúng nhóm người trong đề.'},
    very:{to:'particularly / extremely / highly',note:'Có thể thay bằng một từ mạnh hơn, nhưng không lạm dụng.'},
    big:{to:'major / significant / considerable',note:'“Major” phù hợp với vấn đề hoặc lợi ích lớn.'},
    nice:{to:'pleasant / enjoyable / attractive',note:'Dùng tính từ mô tả chính xác hơn.'},
    get:{to:'receive / obtain / become',note:'Chọn động từ đúng nghĩa thay vì dùng “get” cho mọi trường hợp.'},
    make:{to:'create / encourage / enable',note:'Chọn động từ thể hiện quan hệ ý nghĩa rõ hơn.'}
  };

  const stopWords = new Set('a an the is are am was were be been being to of in on at for from with and or but so because if then than that this these those it its they them their he she his her we our you your i my me do does did can could should would will may might must have has had there here what which who whom whose when where why how about into through during before after above below between among very really often usually sometimes always never some many much more most other another own same such no not only too also just'.split(' '));
  const connectors = ['firstly','secondly','thirdly','in addition','moreover','furthermore','however','on the other hand','therefore','as a result','for example','for instance','in conclusion','to sum up','in short','another point'];
  const fillers = ['um','uh','erm','hmm','you know','i mean','like','well'];


  // Offline language engine v6: spelling, input integrity, relevance and deeper grammar checks.
  const OFFLINE_DICT = new Set((window.OFFLINE_ENGLISH_WORDS || []).map(x=>String(x).toLowerCase()));
  const OFFLINE_COMMON = new Set((window.OFFLINE_COMMON_WORDS || []).map(x=>String(x).toLowerCase()));
  ['ngoc','vstep','vietnam','vietnamese','powerpoint','facebook','motorbike','cohabitation','handicraft','sightseeing','groupwork','canteen'].forEach(x=>OFFLINE_DICT.add(x));
  const FUNCTION_WORDS = new Set('a an the this that these those i you he she it we they me him her us them my your his its our their mine yours ours theirs am is are was were be been being have has had do does did can could should would will may might must to of in on at by for from with about into over under between among and or but so because although if when while as than then there here not no yes very really also only even just usually often sometimes always never every each some any many much more most another other'.split(' '));
  const COMMON_VERBS = new Set('am is are was were be been being have has had having do does did doing can could should would will may might must agree prefer like love enjoy want need choose chose chosen think thought know knew known feel felt say said tell told speak spoke spoken talk talked live lived study studied learn learned learnt use used make made help helped support supported improve improved reduce reduced increase increased provide provided give gave given get got gotten go went gone come came see saw seen visit visited buy bought read wrote written write play played exercise exercised travel traveled travelled eat ate eaten drink drank drunk work worked teach taught explain explained become became keep kept spend spent save saved bring brought create created develop developed allow allowed avoid avoided believe believed consider considered mean meant find found take took taken pay paid cost costs seem seems look looks listen listened communicate communicated cooperate cooperated protect protected plant planted relax relaxed'.split(' '));
  const VIETNAMESE_MARKERS = new Set('toi minh ban la va cua cho voi mot nhung khong co vi nen rat cung trong tren duoi khi nhu duoc se da dang nay kia thich uong sua giao vien hoc sinh tot xau de bai cau hoi tra loi'.split(' '));
  const GENERIC_PROMPT_WORDS = new Set('talk topic question questions answer answers situation option options choice choices best suitable choose choosing selected select think give reason reasons explain less three following country people person ways way things thing issue issues own idea ideas suggested suggestion what why when where who how which your you'.split(' '));
  const BROAD_RELEVANCE_WORDS = new Set('every day days friend friends family people person good like love enjoy help relax work working study studying use using make important useful best favourite favorite often usually sometimes always never country thing things time year years'.split(' '));
  const COMMON_MISSPELLINGS = {techer:'teacher',becuse:'because',beacause:'because',becaus:'because',juce:'juice',helthy:'healthy',enviroment:'environment',environtment:'environment',goverment:'government',developement:'development',knowlege:'knowledge',convinient:'convenient',convienient:'convenient',diffrent:'different',differnt:'different',imporant:'important',importent:'important',beautifull:'beautiful',usefull:'useful',succesful:'successful',responsiblity:'responsibility',oppertunity:'opportunity',oportunity:'opportunity',neccessary:'necessary',necessery:'necessary',seperate:'separate',definately:'definitely',recieve:'receive',acheive:'achieve',beleive:'believe',freind:'friend',favouritee:'favourite',comming:'coming',writting:'writing',speach:'speech',pronounciation:'pronunciation',grammer:'grammar',advices:'advice',informations:'information',childrens:'children',peoples:'people',homeworks:'homework',equipments:'equipment',furnitures:'furniture'};
  const SEMANTIC_FAMILIES = {
    drink:'drink beverage milk juice water tea coffee soft sugar calcium healthy breakfast',
    teacher:'teacher teach student school class lesson subject explain patient strict education knowledge biology',
    sightseeing:'sightseeing visitor travel trip place lake museum park historical culture relax family',
    flower:'flower sunflower rose plant garden birthday celebration beautiful',
    holiday:'holiday vacation summer tet travel rest family beach trip relatives',
    handicraft:'handicraft craft bamboo pottery basket paper flower creativity patience practical',
    bird:'bird birds parrot animal pet wild nature freedom peace luck',
    driving:'drive driver car traffic motorbike passenger road crowded rush',
    home:'home house flat apartment room garden furniture live',
    birthday:'birthday celebrate party gift present cake family friend',
    ice:'ice cream dessert sweet health favorite flavour flavor',
    coffee:'coffee cafe shop friend relax study drink',
    friendship:'friend friendship trust honest support together relationship',
    school:'school high subject teacher student education class learning',
    technology:'technology computer internet device online digital study learning cost source',
    internet:'internet online website social network risk information communicate study',
    dictionary:'dictionary word vocabulary meaning pronunciation spelling translate',
    morning:'morning breakfast exercise routine wake work study',
    music:'music song singer listen instrument creativity language baby traditional culture',
    body:'body language gesture communication eye contact facial expression',
    weather:'weather season hot cold rain sunny climate region',
    exercise:'exercise sport health fit disease mood gym swimming active',
    beach:'beach sea swim travel sand relax holiday',
    fashion:'fashion clothes clothing casual formal wear dress winter',
    personality:'personality kind honest responsible family wife older change',
    park:'park trees green relax exercise children public',
    fruit:'fruit healthy vitamin apple banana orange diet',
    transport:'transport bus taxi motorbike bicycle traffic work convenient cheap',
    parent:'parent parents children family teach love responsibility understand role model',
    swimming:'swim swimming pool health exercise fit',
    email:'email message communication fast convenient popular',
    noise:'noise noisy neighborhood traffic construction music disturb',
    weekend:'weekend relax family friends activity rest',
    collection:'collection collect stamp coin book hobby money',
    restaurant:'restaurant food meal service delicious favorite eat',
    game:'game games play entertainment child skill advantage',
    community:'community volunteer service help benefit activity children',
    examination:'exam examination test study prepare nervous result',
    workplace:'workplace relationship employee colleague communication cooperation gossip criticism trust conflict respect',
    tree:'tree trees forest oxygen carbon environment shade fruit wood animal plant',
    book:'book books reading printed ebook e book attention imagination library',
    marriage:'marriage cohabitation couple financial separation tension family commitment',
    family:'family cooking together love money food safety home meal',
    canteen:'canteen lunch school student cheap convenient time food',
    learning:'learning study online flexible affordable convenient education student',
    presentation:'presentation powerpoint poster video product audience visual',
    university:'university higher education free equal chance unemployment knowledge student',
    work:'work job employee home productivity stress time career',
    foreign:'foreign country travel student experience knowledge memory friend',
    traditional:'traditional music culture history education children value',
    group:'group team work leader cooperate active skill learn',
    self:'self study independence time management academic performance university skill',
    health:'health healthy exercise food disease fit mood lifestyle',
    skill:'skill learn new brain challenge meaningful workplace practice',
    thesis:'thesis journal library source research reliable expert online paid',
    gift:'gift present book clothes ticket flower card photograph meaningful birthday graduation',
    money:'money bank gold house lottery save interest safe expensive',
    relationship:'relationship trust communicate cooperate respect support conflict',
    environment:'environment tree forest carbon oxygen climate pollution protect nature'
  };

  words(JSON.stringify(TESTS)).forEach(w=>{if(w.length>2)OFFLINE_COMMON.add(w);});

  grammarRules.push(
    {re:/\bi am (like|love|prefer|want|need|have|agree|think|know)\b/gi,from:'I am + động từ thường',to:'I + động từ thường',explain:'Không dùng “am” trước động từ thường ở hiện tại đơn.',fix:(m,v)=>`I ${v}`},
    {re:/\bi doesn't\b/gi,from:"I doesn't",to:"I don't",explain:'Với chủ ngữ “I”, dùng “do not/don’t”.'},
    {re:/\b(he|she|it) don't\b/gi,from:"he/she/it don't",to:'he/she/it doesn’t',explain:'Ngôi thứ ba số ít dùng “doesn’t”.',fix:(m,p)=>`${p} doesn't`},
    {re:/\b(we|you|they) doesn't\b/gi,from:"we/you/they doesn't",to:'we/you/they don’t',explain:'Chủ ngữ số nhiều và “you” dùng “don’t”.',fix:(m,p)=>`${p} don't`},
    {re:/\b(doesn't|does not) ([a-z]+)s\b/gi,from:'doesn’t + V-s',to:'doesn’t + V nguyên mẫu',explain:'Sau “doesn’t/does not”, động từ trở về nguyên mẫu.',fix:(m,aux,v)=>`${aux} ${v}`},
    {re:/\b(didn't|did not) (went|saw|did|had|made|took|bought|thought|came|ate|drank|wrote|spoke)\b/gi,from:'didn’t + động từ quá khứ',to:'didn’t + động từ nguyên mẫu',explain:'Sau “didn’t/did not”, dùng động từ nguyên mẫu.',fix:(m,aux,v)=>`${aux} ${{went:'go',saw:'see',did:'do',had:'have',made:'make',took:'take',bought:'buy',thought:'think',came:'come',ate:'eat',drank:'drink',wrote:'write',spoke:'speak'}[v.toLowerCase()]||v}`},
    {re:/\b(i|we|you|they) has\b/gi,from:'I/we/you/they has',to:'I/we/you/they have',explain:'I, we, you, they đi với “have”.',fix:(m,p)=>`${p} have`},
    {re:/\b(everyone|everybody|someone|somebody|nobody|each person|each student) have\b/gi,from:'everyone/each… have',to:'everyone/each… has',explain:'Các chủ ngữ này được xem là số ít nên dùng “has”.',fix:(m,p)=>`${p} has`},
    {re:/\b(children|parents|students|teachers|friends) is\b/gi,from:'danh từ số nhiều + is',to:'danh từ số nhiều + are',explain:'Danh từ số nhiều đi với “are”.',fix:(m,p)=>`${p} are`},
    {re:/\b(traffic|information|advice|furniture|homework|news) are\b/gi,from:'danh từ không đếm được + are',to:'… + is',explain:'Danh từ này thường được dùng như số ít/không đếm được.',fix:(m,p)=>`${p} is`},
    {re:/\bthere are (a|an|one)\b/gi,from:'there are a/an/one…',to:'there is a/an/one…',explain:'Danh từ số ít đi với “there is”.',fix:(m,a)=>`there is ${a}`},
    {re:/\b(many|several|a few) (advantage|disadvantage|reason|benefit|problem|idea|option|student|teacher|book|tree|friend)\b/gi,from:'từ chỉ số nhiều + danh từ số ít',to:'danh từ số nhiều',explain:'Sau many/several/a few, danh từ đếm được cần ở số nhiều.',fix:(m,q,n)=>`${q} ${n}s`},
    {re:/\bone of (the|my|these|those) (reason|advantage|disadvantage|benefit|problem|option|choice|friend|teacher|book)\b/gi,from:'one of + danh từ số ít',to:'one of + danh từ số nhiều',explain:'Sau “one of”, danh từ phải ở số nhiều.',fix:(m,d,n)=>`one of ${d} ${n}s`},
    {re:/\b(much) (people|students|teachers|friends|books|trees|advantages|problems)\b/gi,from:'much + danh từ đếm được số nhiều',to:'many + danh từ số nhiều',explain:'Dùng “many” với danh từ đếm được số nhiều.',fix:(m,q,n)=>`many ${n}`},
    {re:/\bmany (money|time|information|advice|traffic|homework)\b/gi,from:'many + danh từ không đếm được',to:'much/a lot of + danh từ',explain:'Với danh từ không đếm được, dùng “much” hoặc “a lot of”.',fix:(m,n)=>`a lot of ${n}`},
    {re:/\ba lot (people|students|books|money|time|information|advantages|problems)\b/gi,from:'a lot + danh từ',to:'a lot of + danh từ',explain:'Cụm đúng là “a lot of”.',fix:(m,n)=>`a lot of ${n}`},
    {re:/\bmost of people\b/gi,from:'most of people',to:'most people',explain:'Khi nói chung về mọi người, dùng “most people”.'},
    {re:/\bin nowadays\b/gi,from:'in nowadays',to:'nowadays',explain:'“Nowadays” là trạng từ, không cần giới từ “in”.'},
    {re:/\bin the future[,]? i will can\b/gi,from:'will can',to:'will be able to',explain:'Không dùng hai động từ khuyết thiếu liền nhau; dùng “will be able to”.',fix:()=> 'In the future, I will be able to'},
    {re:/\bwill can\b/gi,from:'will can',to:'will be able to',explain:'Không dùng “will can”; dùng “will be able to”.'},
    {re:/\benjoy to ([a-z]+)\b/gi,from:'enjoy to V',to:'enjoy V-ing',explain:'Sau “enjoy” dùng danh động từ V-ing.',fix:(m,v)=>`enjoy ${v.endsWith('e')?v.slice(0,-1):v}ing`},
    {re:/\blook forward to ([a-z]+)\b/gi,from:'look forward to + V',to:'look forward to + V-ing',explain:'“To” trong cụm này là giới từ nên theo sau là V-ing.',fix:(m,v)=>`look forward to ${v.endsWith('e')?v.slice(0,-1):v}ing`},
    {re:/\bspend (?:my|our|their|his|her)? ?time to ([a-z]+)\b/gi,from:'spend time to V',to:'spend time V-ing',explain:'Cấu trúc đúng: “spend time doing something”.',fix:(m,v)=>`spend time ${v.endsWith('e')?v.slice(0,-1):v}ing`},
    {re:/\bmake (homework|exercise|a decision|a choice|a photo)\b/gi,from:'make + cụm từ chưa tự nhiên',to:'do/take/make đúng collocation',explain:'Dùng collocation tự nhiên: do homework/exercise, make a decision/choice, take a photo.',fix:(m,n)=>({homework:'do homework',exercise:'do exercise','a decision':'make a decision','a choice':'make a choice','a photo':'take a photo'}[n.toLowerCase()]||m)},
    {re:/\bstrong (rain|traffic)\b/gi,from:'strong rain/traffic',to:'heavy rain/traffic',explain:'Collocation tự nhiên là “heavy rain” hoặc “heavy traffic”.',fix:(m,n)=>`heavy ${n}`},
    {re:/\bexplain me\b/gi,from:'explain me',to:'explain to me',explain:'“Explain” cần “to” trước người nghe.'},
    {re:/\bsay me\b/gi,from:'say me',to:'tell me',explain:'Dùng “tell + someone”; “say” thường đi với nội dung được nói.'},
    {re:/\bdespite of\b/gi,from:'despite of',to:'despite / in spite of',explain:'Dùng “despite” không có “of”, hoặc dùng “in spite of”.'},
    {re:/\bon the other hands\b/gi,from:'on the other hands',to:'on the other hand',explain:'Cụm cố định là “on the other hand”.'},
    {re:/\bin the other hand\b/gi,from:'in the other hand',to:'on the other hand',explain:'Cụm đúng là “on the other hand”.'},
    {re:/\bin contrary\b/gi,from:'in contrary',to:'on the contrary',explain:'Cụm đúng là “on the contrary”.'},
    {re:/\bmy parents is\b/gi,from:'my parents is',to:'my parents are',explain:'“Parents” là số nhiều nên dùng “are”.'},
    {re:/\bmy friend have\b/gi,from:'my friend have',to:'my friend has',explain:'“My friend” là ngôi thứ ba số ít nên dùng “has”.'},
    {re:/\bmy friends has\b/gi,from:'my friends has',to:'my friends have',explain:'“My friends” là số nhiều nên dùng “have”.'},
    {re:/\bi have (went|saw|did|wrote|ate|drank|spoke|took)\b/gi,from:'have + quá khứ đơn',to:'have + quá khứ phân từ',explain:'Sau “have/has” trong hiện tại hoàn thành, dùng quá khứ phân từ.',fix:(m,v)=>`I have ${{went:'gone',saw:'seen',did:'done',wrote:'written',ate:'eaten',drank:'drunk',spoke:'spoken',took:'taken'}[v.toLowerCase()]||v}`},
    {re:/\bsince (\d+) (years?|months?|weeks?|days?)\b/gi,from:'since + khoảng thời gian',to:'for + khoảng thời gian',explain:'“For” đi với khoảng thời gian; “since” đi với mốc thời gian.',fix:(m,n,u)=>`for ${n} ${u}`},
    {re:/\bfor (19|20)\d{2}\b/gi,from:'for + năm',to:'since + năm',explain:'Một năm cụ thể là mốc thời gian nên dùng “since”.',fix:m=>m.replace(/^for/i,'since')},
    {re:/\b(a|an) (people|children|students|teachers|friends|books|trees)\b/gi,from:'a/an + danh từ số nhiều',to:'bỏ a/an hoặc dùng danh từ số ít',explain:'“A/an” chỉ đi với danh từ đếm được số ít.',fix:(m,a,n)=>n},
    {re:/\bthis (reasons|advantages|problems|ideas|options)\b/gi,from:'this + danh từ số nhiều',to:'these + danh từ số nhiều',explain:'“This” đi với số ít; số nhiều dùng “these”.',fix:(m,n)=>`these ${n}`},
    {re:/\bthese (reason|advantage|problem|idea|option)\b/gi,from:'these + danh từ số ít',to:'these + danh từ số nhiều',explain:'“These” đi với danh từ số nhiều.',fix:(m,n)=>`these ${n}s`},
    {re:/\bmake me (happy|sad|tired|relaxed|confident)ly\b/gi,from:'make me + trạng từ',to:'make me + tính từ',explain:'Sau “make + tân ngữ”, dùng tính từ để mô tả trạng thái.',fix:(m,a)=>`make me ${a}`},
    {re:/\bfeel (happily|sadly|comfortably|confidently)\b/gi,from:'feel + trạng từ',to:'feel + tính từ',explain:'Sau “feel” dùng tính từ.',fix:(m,a)=>`feel ${{happily:'happy',sadly:'sad',comfortably:'comfortable',confidently:'confident'}[a.toLowerCase()]}`},
    {re:/\b(people|students|children) can be (relax|interest|bore|excite)\b/gi,from:'be + động từ gốc để chỉ cảm xúc',to:'be + tính từ -ed',explain:'Khi nói cảm xúc của người, thường dùng tính từ dạng -ed.',fix:(m,p,a)=>`${p} can be ${{relax:'relaxed',interest:'interested',bore:'bored',excite:'excited'}[a.toLowerCase()]}`}
  );

  function e(value='') {
    return String(value).replace(/[&<>'"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[ch]));
  }
  function revealBox(label, content, kind='translation-reveal') {
    if(!content)return '';
    return `<details class="reveal-box ${kind}"><summary>${e(label)}</summary><div class="reveal-content">${content}</div></details>`;
  }
  function translationBox(text, label='Xem bản dịch') {
    return state.setup.translation && text ? revealBox(label, e(text), 'translation-reveal') : '';
  }
  function hintBox(text) {
    return revealBox('Xem gợi ý', e(text), 'practice-only hint-reveal');
  }
  function clamp(n,min=0,max=100){return Math.min(max,Math.max(min,n));}
  function toast(message){toastEl.textContent=message;toastEl.classList.add('show');clearTimeout(toastEl._t);toastEl._t=setTimeout(()=>toastEl.classList.remove('show'),2400);}
  function formatTime(sec){sec=Math.max(0,Math.round(sec));return `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;}
  function words(text){return (String(text).toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g)||[]);}
  function uniqueRatio(tokens){return tokens.length ? new Set(tokens).size/tokens.length : 0;}
  function debounce(fn,ms=180){let t;return (...args)=>{clearTimeout(t);t=setTimeout(()=>fn(...args),ms);};}
  function navActive(view){document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===view));}
  function setView(view){state.view=view;navActive(view);window.scrollTo({top:0,behavior:'smooth'});render();}
  function getTest(id){return TESTS.find(t=>Number(t.id)===Number(id));}
  function download(name,content,type='text/plain;charset=utf-8'){
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }

  document.addEventListener('click', evt => {
    const viewBtn=evt.target.closest('[data-view]');
    if(viewBtn){setView(viewBtn.dataset.view);return;}
    const modeBtn=evt.target.closest('[data-mode-pick]');
    if(modeBtn){state.mode=modeBtn.dataset.modePick;localStorage.setItem('ngoc-mode',state.mode);document.querySelectorAll('[data-mode-pick]').forEach(x=>x.classList.toggle('selected',x.dataset.modePick===state.mode));}
  });

  document.getElementById('themeToggle').addEventListener('click',()=>{
    const root=document.documentElement;const dark=root.dataset.theme==='dark';root.dataset.theme=dark?'light':'dark';localStorage.setItem('ngoc-theme',dark?'light':'dark');
  });
  const savedTheme=localStorage.getItem('ngoc-theme'); if(savedTheme) document.documentElement.dataset.theme=savedTheme;

  function render(){
    cleanupExamRuntime(false);
    if(state.view==='home') renderHome();
    if(state.view==='tests') renderTests();
    if(state.view==='topics') renderTopics();
    if(state.view==='history') renderHistory();
    if(state.view==='setup') renderSetup();
    if(state.view==='exam') renderExam();
    if(state.view==='report') renderReport();
    app.focus({preventScroll:true});
  }

  function renderHome(){
    const tpl=document.getElementById('homeTemplate');app.replaceChildren(tpl.content.cloneNode(true));
    document.querySelectorAll('[data-mode-pick]').forEach(x=>x.classList.toggle('selected',x.dataset.modePick===state.mode));
    document.getElementById('quickStart').onclick=()=>openSetup(TESTS[Math.floor(Math.random()*TESTS.length)].id);
  }

  function renderTests(){
    app.innerHTML=`<section class="shell page-head"><span class="eyebrow">${TESTS.length} BÀI THI</span><h1>Chọn bộ đề Speaking</h1><p class="muted">Gồm đề mẫu, 20 bài luyện và các đề được tái dựng từ review thí sinh gần đây.</p>
      <div class="toolbar"><label class="search">⌕<input id="testSearch" placeholder="Tìm theo chủ đề, ví dụ: reading, sports, travel…"></label><select id="testFilter" class="select"><option value="all">Tất cả đề</option><option value="review">Đề review mới</option><option value="official">Đề mẫu chính thức</option><option value="practice">20 bài luyện gốc</option></select><button class="btn primary" id="randomTest">Đề ngẫu nhiên</button></div></section><section class="shell test-grid" id="testGrid"></section>`;
    const grid=document.getElementById('testGrid');
    const draw=()=>{
      const q=document.getElementById('testSearch').value.trim().toLowerCase();const f=document.getElementById('testFilter').value;
      const list=TESTS.filter(t=>(f==='all'||(f==='official'&&t.official)||(f==='review'&&t.review)||(f==='practice'&&!t.official&&!t.review))&&(`${t.title} ${t.title_vi} ${t.part3.topic_en} ${t.part3.topic_vi} ${t.review_label||''}`.toLowerCase().includes(q)));
      grid.innerHTML=list.length?list.map(testCard).join(''):`<div class="empty card">Không tìm thấy đề phù hợp.</div>`;
      grid.querySelectorAll('[data-open-test]').forEach(b=>b.onclick=()=>openSetup(b.dataset.openTest));
    };
    document.getElementById('testSearch').addEventListener('input',debounce(draw));document.getElementById('testFilter').onchange=draw;document.getElementById('randomTest').onclick=()=>openSetup(TESTS[Math.floor(Math.random()*TESTS.length)].id);draw();
  }
  function testCard(t){const label=t.official?'<span class="part-tags"><span class="official-badge">ĐỀ MẪU CHÍNH THỨC</span></span>':t.review?`<span class="part-tags"><span class="review-badge">REVIEW MỚI · ${e(t.review_label||'')}</span></span>`:`SPEAKING TEST ${t.id}`;return `<article class="test-card card ${t.review?'review-test':''}"><span class="num">${label}</span><h3>${e(t.title)}</h3><div class="vi">${e(t.title_vi)}</div><div class="part-tags"><span>Part 1 · 3’</span><span>Part 2 · 4’</span><span>Part 3 · 5’</span></div><div class="topic3"><b>Topic Development</b><br>${e(t.part3.topic_en)}</div>${t.review_note?`<p class="review-note">${e(t.review_note)}</p>`:''}<button class="btn primary" data-open-test="${t.id}">Mở đề</button></article>`;}
  function openSetup(id){state.selectedTest=getTest(id);state.view='setup';navActive('tests');render();}

  function renderTopics(){
    const counts={part1:TOPIC_BANK.part1.length,part2:TOPIC_BANK.part2.length,part3:TOPIC_BANK.part3.length};
    app.innerHTML=`<section class="shell page-head"><span class="eyebrow">LUYỆN RIÊNG TỪNG DẠNG</span><h1>Ngân hàng theo chủ đề</h1><p class="muted">Đã gộp đầy đủ nội dung từ 21 bộ đề và tài liệu luyện Speaking VSTEP.</p><div class="topic-tabs"><button class="chip ${state.topicTab==='part1'?'active':''}" data-topic-tab="part1">Part 1 · ${counts.part1} chủ đề</button><button class="chip ${state.topicTab==='part2'?'active':''}" data-topic-tab="part2">Part 2 · ${counts.part2} tình huống</button><button class="chip ${state.topicTab==='part3'?'active':''}" data-topic-tab="part3">Part 3 · ${counts.part3} chủ đề</button></div><div class="topic-toolbar"><label class="search">⌕<input id="topicSearch" value="${e(state.topicQuery)}" placeholder="Tìm chủ đề hoặc câu hỏi…"></label><span class="topic-count" id="topicCount"></span></div></section><section class="shell topic-list" id="topicList"></section>`;
    document.querySelectorAll('[data-topic-tab]').forEach(b=>b.onclick=()=>{state.topicTab=b.dataset.topicTab;state.topicQuery='';renderTopics();});
    document.getElementById('topicSearch').addEventListener('input',debounce(ev=>{state.topicQuery=ev.target.value;drawTopics();},100));drawTopics();
  }
  function drawTopics(){
    const all=TOPIC_BANK[state.topicTab]||[];const q=state.topicQuery.trim().toLowerCase();
    const list=all.map((item,index)=>({item,index})).filter(({item})=>{
      if(!q)return true;
      const searchable=state.topicTab==='part1'?[item.name,item.vi,...(item.questions||[]).flatMap(x=>[x.en,x.vi])]:state.topicTab==='part2'?[item.name,item.vi,item.prompt,item.prompt_vi]:[item.name,item.vi,item.topic,...(item.ideas||[]).flatMap(x=>[x.en,x.vi]),...(item.followups||[]).flatMap(x=>[x.en,x.vi])];
      return searchable.join(' ').toLowerCase().includes(q);
    });
    const box=document.getElementById('topicList');const count=document.getElementById('topicCount');
    if(count)count.textContent=`Hiển thị ${list.length}/${all.length}`;
    if(!list.length){box.innerHTML='<div class="empty card">Không tìm thấy chủ đề phù hợp.</div>';return;}
    box.innerHTML=list.map(({item,index})=>`<article class="topic-card card"><div class="topic-card-head"><div><h3>${e(item.name)}</h3>${item.source?`<small>${e(item.source)}</small>`:''}</div></div>${item.vi?revealBox('Xem nghĩa chủ đề',e(item.vi),'translation-reveal'):''}${state.topicTab==='part1'?`<ol class="question-list">${(item.questions||[]).map(q=>`<li><span>${e(q.en)}</span>${q.vi?revealBox('Xem bản dịch',e(q.vi),'translation-reveal'):''}</li>`).join('')}</ol>`:state.topicTab==='part2'?`<p>${e(item.prompt)}</p>${item.prompt_vi?revealBox('Xem bản dịch',e(item.prompt_vi),'translation-reveal'):''}`:`<p><b>${e(item.topic)}</b></p><div class="mindmap topic-mindmap">${(item.ideas||[]).map(x=>`<div class="idea"><b>${e(x.en)}</b>${x.vi?revealBox('Xem nghĩa gợi ý',e(x.vi),'translation-reveal'):''}</div>`).join('')}</div>${(item.followups||[]).length?`<details class="reveal-box hint-reveal"><summary>Xem câu hỏi mở rộng</summary><div class="reveal-content">${item.followups.map((x,n)=>`<p><b>${n+1}. ${e(x.en)}</b>${x.vi?`<br><span class="vi">${e(x.vi)}</span>`:''}</p>`).join('')}</div></details>`:''}`}<div class="topic-actions"><button class="btn primary" data-practice-topic="${index}">Luyện chủ đề này</button><button class="btn ghost" data-speak-topic="${index}">🔊 Nghe đề</button></div></article>`).join('');
    box.querySelectorAll('[data-speak-topic]').forEach(b=>b.onclick=()=>{const item=all[+b.dataset.speakTopic];speak(state.topicTab==='part1'?(item.questions||[]).map(x=>x.en).join('. '):state.topicTab==='part2'?item.prompt:`${item.topic}. ${(item.ideas||[]).map(x=>x.en).join('. ')}`)});
    box.querySelectorAll('[data-practice-topic]').forEach(b=>b.onclick=()=>startStandaloneTopic(all[+b.dataset.practiceTopic],state.topicTab));
  }
  function startStandaloneTopic(item,type){
    let test={id:`topic-${Date.now()}`,title:item.name,title_vi:item.vi,source:'Ngân hàng luyện theo chủ đề',official:false};
    if(type==='part1') test={...test,part1:{topics:[{en:item.name,vi:item.vi,questions:item.questions.map(q=>typeof q==='string'?{en:q,vi:''}:{en:q.en||'',vi:q.vi||''})}]},part2:{prompt_en:'',prompt_vi:''},part3:{topic_en:'',topic_vi:'',ideas:[],followups:[]},singlePart:0};
    if(type==='part2') test={...test,part1:{topics:[]},part2:{prompt_en:item.prompt,prompt_vi:item.prompt_vi||''},part3:{topic_en:'',topic_vi:'',ideas:[],followups:[]},singlePart:1};
    if(type==='part3') test={...test,part1:{topics:[]},part2:{prompt_en:'',prompt_vi:''},part3:{topic_en:item.topic,topic_vi:item.vi,ideas:item.ideas.map(x=>typeof x==='string'?{en:x,vi:''}:{en:x.en||'',vi:x.vi||''}),followups:(item.followups||[]).map(q=>typeof q==='string'?{en:q,vi:''}:{en:q.en||'',vi:q.vi||''})},singlePart:2};
    state.selectedTest=test;state.mode='practice';state.view='setup';render();
  }

  function renderSetup(){
    const t=state.selectedTest;if(!t){setView('tests');return;}
    const single=Number.isInteger(t.singlePart);
    if(single)state.setup.startPart=t.singlePart;
    else if(!Number.isInteger(state.setup.startPart)||state.setup.startPart<0||state.setup.startPart>2)state.setup.startPart=0;
    app.innerHTML=`<section class="shell setup-wrap"><div class="setup-grid"><article class="setup-card card"><div class="setup-title"><span class="big-num">${t.official?'M':single?'L':t.review?'R':String(t.id).padStart(2,'0')}</span><div><span class="eyebrow">${single?'LUYỆN CHỦ ĐỀ':t.official?'ĐỀ MẪU CHÍNH THỨC':t.review?`ĐỀ REVIEW · ${e(t.review_label||'')}`:`SPEAKING TEST ${t.id}`}</span><h1>${e(t.title)}</h1><p>${e(t.title_vi)}</p></div></div>${single?'':`<p class="part-choice-note">Chọn phần Ngọc muốn làm trước. Sau khi bắt đầu vẫn có thể chuyển qua lại giữa ba phần.</p>`}<div class="overview-parts">${partMeta.filter((_,i)=>!single||i===t.singlePart).map((p,i)=>{const actual=single?t.singlePart:i;return `<button type="button" class="overview-part part-choice ${state.setup.startPart===actual?'selected':''}" data-start-part="${actual}"><span>0${actual+1}</span><div><b>${p.name}</b><small>${partSummary(t,actual)}</small></div><strong>${formatTime(p.seconds)}</strong></button>`}).join('')}</div><div class="source-note">Nguồn nội dung: ${e(t.source)}. Web chấm nhanh bằng bộ phân tích cục bộ và gửi bản chép lời đến AI qua Vercel Function để sửa sâu hơn. Nếu AI không kết nối được, toàn bộ phần chấm offline vẫn hoạt động. Điểm và nhận xét chỉ dùng để luyện tập.</div></article><aside class="setup-card card"><span class="eyebrow">THIẾT LẬP</span><h2>Trước khi bắt đầu</h2><div class="setting-row"><div><b>Chế độ</b><small>Hiển thị hỗ trợ khi làm bài</small></div><div class="segmented"><button data-set-mode="practice" class="${state.mode==='practice'?'active':''}">Luyện tập</button><button data-set-mode="exam" class="${state.mode==='exam'?'active':''}">Thi thật</button></div></div><div class="setting-row"><div><b>Thời gian chuẩn bị</b><small>30s / 60s / 60s trong chế độ luyện</small></div><input id="prepCheck" type="checkbox" ${state.setup.prep?'checked':''}></div><div class="setting-row"><div><b>Hỗ trợ bản dịch</b><small>Hiện nút “Xem bản dịch” trong chế độ luyện</small></div><input id="transCheck" type="checkbox" ${state.setup.translation?'checked':''}></div><div class="setting-row"><div><b>Micro và nhận dạng</b><small>Hoạt động tốt nhất trên Chrome/Edge qua HTTPS</small></div><button class="btn ghost" id="micCheck">Kiểm tra</button></div><div class="setup-footer"><button class="btn ghost" data-view="tests">Quay lại</button><button class="btn primary" id="beginExam">Bắt đầu với Part ${state.setup.startPart+1}</button></div></aside></div></section>`;
    document.querySelectorAll('[data-set-mode]').forEach(b=>b.onclick=()=>{state.mode=b.dataset.setMode;localStorage.setItem('ngoc-mode',state.mode);renderSetup();});
    document.querySelectorAll('[data-start-part]').forEach(b=>b.onclick=()=>{state.setup.startPart=Number(b.dataset.startPart);renderSetup();});
    document.getElementById('prepCheck').onchange=e=>state.setup.prep=e.target.checked;document.getElementById('transCheck').onchange=e=>state.setup.translation=e.target.checked;document.getElementById('micCheck').onclick=testMicrophone;document.getElementById('beginExam').onclick=beginExam;
  }
  function partSummary(t,i){if(i===0)return `${(t.part1.topics||[]).length} chủ đề · ${(t.part1.topics||[]).reduce((n,x)=>n+x.questions.length,0)} câu`;if(i===1)return 'Chọn phương án và so sánh 3 lựa chọn';return `${(t.part3.ideas||[]).length} ý gợi ý · ${(t.part3.followups||[]).length} câu mở rộng`;}
  async function testMicrophone(){try{const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop());toast('Micro hoạt động tốt.');}catch(err){toast('Không truy cập được micro. Hãy cấp quyền cho trình duyệt.');}}

  function beginExam(){
    const t=state.selectedTest;const startPart=Number.isInteger(t.singlePart)?t.singlePart:(Number.isInteger(state.setup.startPart)?state.setup.startPart:0);
    state.exam={test:t,partIndex:startPart,results:[],drafts:{},status:'ready',remaining:partMeta[startPart].seconds,total:partMeta[startPart].seconds,startedAt:null,stream:null,recorder:null,chunks:[],speech:null,finalText:'',interimText:'',confidence:[],audio:null,analyser:null,audioContext:null,analysisTimer:null,silenceFrames:0,totalFrames:0,pendingFinish:false};
    state.view='exam';render();
  }

  function requiredPartIndexes(ex){return Number.isInteger(ex.test.singlePart)?[ex.test.singlePart]:[0,1,2];}
  function completedPartCount(ex){return requiredPartIndexes(ex).filter(i=>ex.results.some(r=>r.partIndex===i)).length;}
  function allRequiredPartsDone(ex){return completedPartCount(ex)===requiredPartIndexes(ex).length;}
  function nextIncompletePart(ex){
    const required=requiredPartIndexes(ex);for(let offset=1;offset<=required.length;offset++){const i=required[(required.indexOf(ex.partIndex)+offset)%required.length];if(!ex.results.some(r=>r.partIndex===i))return i;}return ex.partIndex;
  }
  function saveCurrentDraft(){
    const ex=state.exam;if(!ex)return;const box=document.getElementById('transcript');const transcript=(box?.value||ex.finalText||'').trim();
    if(transcript||ex.audio||ex.lastDuration){ex.drafts[ex.partIndex]={transcript,audio:ex.audio,lastDuration:ex.lastDuration,lastSilence:ex.lastSilence,lastConfidence:ex.lastConfidence};}
    else delete ex.drafts[ex.partIndex];
  }
  function loadPartRuntime(index){
    const ex=state.exam;const draft=ex.drafts[index]||{};ex.partIndex=index;ex.status=(draft.transcript||draft.audio)?'stopped':'ready';ex.remaining=partMeta[index].seconds;ex.total=ex.remaining;ex.startedAt=null;ex.stream=null;ex.recorder=null;ex.chunks=[];ex.speech=null;ex.finalText=draft.transcript||'';ex.interimText='';ex.confidence=[];ex.audio=draft.audio||null;ex.analyser=null;ex.audioContext=null;ex.analysisTimer=null;ex.silenceFrames=0;ex.totalFrames=0;ex.lastDuration=draft.lastDuration||null;ex.lastSilence=draft.lastSilence||0;ex.lastConfidence=draft.lastConfidence??null;
  }
  async function switchExamPart(target){
    const ex=state.exam;target=Number(target);if(!ex||target===ex.partIndex||!requiredPartIndexes(ex).includes(target))return;
    if(ex.status==='recording')await stopRecording();else cleanupExamRuntime(true);
    saveCurrentDraft();loadPartRuntime(target);renderExam();toast(`Đã chuyển sang Part ${target+1}. Bản nháp phần trước đã được giữ lại.`);
  }

  function renderExam(){
    const ex=state.exam;if(!ex){setView('tests');return;}const t=ex.test;const p=partMeta[ex.partIndex];const result=ex.results.find(r=>r.partIndex===ex.partIndex);const draft=ex.drafts[ex.partIndex];const modeClass=state.mode==='exam'?'exam-mode':'';const required=requiredPartIndexes(ex);const completed=completedPartCount(ex);const willComplete=required.every(i=>i===ex.partIndex||ex.results.some(r=>r.partIndex===i));const submitLabel=willComplete?'Nộp bài và xem góp ý':result?'Cập nhật phần này':'Lưu phần này';const displayTranscript=draft?.transcript||ex.finalText||result?.transcript||'';const displayAudio=draft?.audio?.url||result?.audioUrl||ex.audio?.url||'';
    app.innerHTML=`<section class="exam-shell ${modeClass}"><aside class="exam-sidebar"><div><span class="exam-id">${t.official?'ĐỀ MẪU':Number.isInteger(t.singlePart)?'LUYỆN CHỦ ĐỀ':`TEST ${t.id}`}</span><h2>${e(t.title)}</h2></div><div class="part-nav-note">Chọn phần muốn làm</div><div class="exam-steps">${partMeta.map((m,i)=>{const hidden=Number.isInteger(t.singlePart)&&i!==t.singlePart;const done=ex.results.some(r=>r.partIndex===i);const hasDraft=Boolean(ex.drafts[i]?.transcript||ex.drafts[i]?.audio);return hidden?'':`<button type="button" data-switch-part="${i}" class="exam-step ${i===ex.partIndex?'active':''} ${done?'done':''} ${hasDraft&&!done?'draft':''}"><span class="step-n">${done?'✓':i+1}</span><div><b>${m.label}</b><small>${done?'Đã nộp':hasDraft?'Có bản nháp':`${m.seconds/60} phút`}</small></div></button>`}).join('')}</div><div class="completion-status">Đã hoàn thành <b>${completed}/${required.length}</b> phần</div><div class="sidebar-actions"><button class="btn ghost" id="exitExam">Thoát</button><button class="btn danger" id="resetPart">Làm lại phần</button></div></aside><main class="exam-main"><div class="exam-top"><div><span class="part-label">${p.label.toUpperCase()} · ${p.name.toUpperCase()}</span><h1>${partHeading(t,ex.partIndex)}</h1><span id="phaseBadge" class="phase-badge">${ex.status==='recording'?'ĐANG GHI ÂM':ex.status==='preparing'?'ĐANG CHUẨN BỊ':draft?'CÓ BẢN NHÁP':result?'ĐÃ NỘP':'SẴN SÀNG'}</span></div><div class="timer-wrap"><div class="timer-ring" id="timerRing" style="--p:${100*(1-ex.remaining/ex.total)}"><strong id="timerText">${formatTime(ex.remaining)}</strong></div></div></div>${promptHtml(t,ex.partIndex)}<section class="recorder-card card"><button class="mic-btn ${ex.status==='recording'?'recording':''}" id="micBtn" aria-label="Bắt đầu hoặc dừng ghi âm">${ex.status==='recording'?'■':'🎙'}</button><div class="record-status"><b id="recordTitle">${draft?'Đã giữ bản nháp':result?'Phần này đã được nộp':ex.status==='recording'?'Đang ghi âm…':'Nhấn micro để bắt đầu'}</b><small id="recordHint">${draft?'Có thể tiếp tục sửa rồi nộp, hoặc chuyển sang phần khác.':result?'Có thể nghe lại, sửa và nộp lại phần này.':'Đồng hồ sẽ tự chạy khi bắt đầu.'}</small></div><div class="audio-bars ${ex.status==='recording'?'live':''}" id="audioBars">${'<i></i>'.repeat(12)}</div></section><div class="transcript-box"><label for="transcript">BẢN CHÉP LỜI ${speechSupported()?'TỰ ĐỘNG':'(NHẬP THỦ CÔNG)'}</label><textarea id="transcript" placeholder="Bản chép lời tiếng Anh sẽ xuất hiện tại đây. Ngọc có thể sửa lại nếu hệ thống nghe nhầm.">${e(displayTranscript)}</textarea><div id="interim" class="translation"></div><div id="inputGuard" class="input-guard neutral"><b>Kiểm tra đầu vào cục bộ</b><span>Web sẽ báo nếu bản nhập quá ngắn, lạc đề, sai chính tả nhiều hoặc có dấu hiệu gõ linh tinh.</span></div>${displayAudio?`<audio controls src="${displayAudio}" style="width:100%;margin-top:10px"></audio>`:''}</div><div class="exam-controls"><button class="btn ghost" id="speakPrompt">🔊 Nghe đề</button><div><button class="btn secondary" id="skipPrep">${ex.status==='preparing'?'Bỏ qua chuẩn bị':'Bắt đầu lại'}</button> <button class="btn primary" id="submitPart">${submitLabel}</button></div></div></main></section>`;
    document.getElementById('exitExam').onclick=()=>{if(confirm('Thoát bài thi? Các phần chưa nộp sẽ không được lưu vào lịch sử.'))setView('tests');};
    document.querySelectorAll('[data-switch-part]').forEach(b=>b.onclick=()=>switchExamPart(b.dataset.switchPart));
    document.getElementById('resetPart').onclick=resetCurrentPart;document.getElementById('micBtn').onclick=toggleRecording;document.getElementById('skipPrep').onclick=()=>{if(ex.status==='preparing')startRecordingNow();else resetCurrentPart();};document.getElementById('submitPart').onclick=submitCurrentPart;document.getElementById('speakPrompt').onclick=()=>speak(promptText(t,ex.partIndex));
    document.getElementById('transcript').addEventListener('input',debounce(()=>{saveCurrentDraft();updateInputGuard();},180));updateInputGuard();
    if(result) document.getElementById('micBtn').disabled=false;
  }
  function partHeading(t,i){if(i===0)return (t.part1.topics||[]).map(x=>x.en).join(' · ')||'Social Interaction';if(i===1)return 'Choose the best option';return t.part3.topic_en||'Topic Development';}
  function promptText(t,i){if(i===0)return (t.part1.topics||[]).flatMap(x=>[x.en,...x.questions.map(q=>q.en)]).join('. ');if(i===1)return t.part2.prompt_en;return [t.part3.topic_en,...(t.part3.ideas||[]).map(x=>x.en),...(t.part3.followups||[]).map(x=>x.en)].join('. ');}
  function promptHtml(t,i){
    if(i===0)return `<article class="prompt-card card"><h3>Answer the following questions</h3>${(t.part1.topics||[]).map(topic=>`<section class="topic-block"><div class="topic-name"><div><b>${e(topic.en)}</b>${translationBox(topic.vi,'Xem nghĩa chủ đề')}</div></div>${topic.questions.map((q,n)=>`<div class="question"><span class="qnum">${n+1}</span><div>${e(q.en)}${translationBox(q.vi)}</div></div>`).join('')}</section>`).join('')}${hintBox('Tránh câu trả lời một từ. Mỗi câu nên có: câu trả lời trực tiếp + lý do + một chi tiết hoặc ví dụ cụ thể.')}</article>`;
    if(i===1)return `<article class="prompt-card card"><h3>Situation</h3><p>${e(t.part2.prompt_en)}</p>${translationBox(t.part2.prompt_vi)}${hintBox('Nêu lựa chọn tốt nhất → lý do thứ nhất → lý do thứ hai → nhận xét hai phương án còn lại → kết luận lại lựa chọn.')}</article>`;
    return `<article class="prompt-card card"><h3>${e(t.part3.topic_en)}</h3>${translationBox(t.part3.topic_vi,'Xem bản dịch chủ đề')}<div class="mindmap">${(t.part3.ideas||[]).map(x=>`<div class="idea"><b>${e(x.en)}</b>${translationBox(x.vi,'Xem nghĩa gợi ý')}</div>`).join('')}</div>${(t.part3.followups||[]).length?`<div class="followups"><b>Follow-up questions</b>${t.part3.followups.map((q,n)=>`<div class="question"><span class="qnum">${n+1}</span><div>${e(q.en)}${translationBox(q.vi)}</div></div>`).join('')}</div>`:''}${hintBox('Phát triển từng nhánh bằng giải thích hoặc ví dụ. Nên thêm một ý riêng, dùng từ nối rõ ràng và kết thúc bằng một câu kết luận.')}</article>`;
  }
  function speechSupported(){return Boolean(window.SpeechRecognition||window.webkitSpeechRecognition);}
  function isLastRequiredPart(ex){return allRequiredPartsDone(ex);}

  async function toggleRecording(){const ex=state.exam;if(ex.status==='recording'){await stopRecording();renderExam();return;}if(ex.status==='preparing'){startRecordingNow();return;}await prepareAndRecord();}
  async function prepareAndRecord(){
    const ex=state.exam;try{ex.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});}catch(err){toast('Không mở được micro. Bạn vẫn có thể nhập bản chép lời thủ công.');ex.stream=null;}
    if(state.mode==='practice'&&state.setup.prep){startPreparation();}else startRecordingNow();
  }
  function startPreparation(){const ex=state.exam;const secs=partMeta[ex.partIndex].prep;ex.status='preparing';ex.remaining=secs;ex.total=secs;renderExam();const overlay=document.createElement('div');overlay.className='prep-overlay';overlay.id='prepOverlay';overlay.innerHTML=`<div class="prep-box card"><span class="eyebrow">THỜI GIAN CHUẨN BỊ</span><div class="prep-count" id="prepCount">${secs}</div><p>Đọc đề, chọn ý chính và sắp xếp câu trả lời.</p><button class="btn primary" id="prepSkip">Bắt đầu nói ngay</button></div>`;document.body.appendChild(overlay);document.getElementById('prepSkip').onclick=startRecordingNow;startTimer(secs,()=>startRecordingNow(),true);}
  async function startRecordingNow(){
    const ex=state.exam;if(!ex)return;document.getElementById('prepOverlay')?.remove();clearInterval(ex.timer);ex.status='recording';ex.total=partMeta[ex.partIndex].seconds;ex.remaining=ex.total;ex.startedAt=Date.now();ex.chunks=[];ex.audio=null;ex.finalText='';ex.interimText='';ex.confidence=[];ex.silenceFrames=0;ex.totalFrames=0;
    if(!ex.stream){try{ex.stream=await navigator.mediaDevices.getUserMedia({audio:true});}catch(err){ex.stream=null;}}
    if(ex.stream&&window.MediaRecorder){
      try{ex.recorder=new MediaRecorder(ex.stream);ex.recorder.ondataavailable=ev=>{if(ev.data.size)ex.chunks.push(ev.data)};ex.recorder.start(250);startAudioAnalysis();}catch(err){ex.recorder=null;}
    }
    startSpeechRecognition();renderExam();startTimer(ex.total,async()=>{await stopRecording();renderExam();toast('Hết thời gian. Bản ghi đã được dừng.');},false);
  }
  function startTimer(seconds,onDone,isPrep){const ex=state.exam;clearInterval(ex.timer);const started=Date.now();ex.remaining=seconds;ex.timer=setInterval(()=>{const elapsed=(Date.now()-started)/1000;ex.remaining=Math.max(0,seconds-elapsed);const txt=document.getElementById(isPrep?'prepCount':'timerText');if(txt)txt.textContent=isPrep?Math.ceil(ex.remaining):formatTime(ex.remaining);const ring=document.getElementById('timerRing');if(ring)ring.style.setProperty('--p',100*(1-ex.remaining/seconds));if(ex.remaining<=0){clearInterval(ex.timer);onDone();}},200);}
  function startSpeechRecognition(){
    const ex=state.exam;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;const r=new SR();r.lang='en-US';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
    r.onresult=ev=>{let interim='';for(let i=ev.resultIndex;i<ev.results.length;i++){const res=ev.results[i],text=res[0].transcript.trim();if(res.isFinal){ex.finalText+=(ex.finalText?' ':'')+text;ex.confidence.push(Number(res[0].confidence||0));}else interim+=text+' ';}ex.interimText=interim.trim();const box=document.getElementById('transcript');if(box&&document.activeElement!==box){box.value=(ex.finalText+' '+ex.interimText).trim();updateInputGuard();}const tmp=document.getElementById('interim');if(tmp)tmp.textContent=ex.interimText?`Đang nghe: ${ex.interimText}`:'';};
    r.onerror=()=>{};r.onend=()=>{if(ex.status==='recording'){try{r.start()}catch(_){}}};try{r.start();ex.speech=r;}catch(_){}
  }
  function startAudioAnalysis(){const ex=state.exam;if(!ex.stream)return;try{const C=window.AudioContext||window.webkitAudioContext;ex.audioContext=new C();const src=ex.audioContext.createMediaStreamSource(ex.stream);ex.analyser=ex.audioContext.createAnalyser();ex.analyser.fftSize=1024;src.connect(ex.analyser);const data=new Float32Array(ex.analyser.fftSize);ex.analysisTimer=setInterval(()=>{ex.analyser.getFloatTimeDomainData(data);let sum=0;for(const x of data)sum+=x*x;const rms=Math.sqrt(sum/data.length);ex.totalFrames++;if(rms<.018)ex.silenceFrames++;const bars=document.querySelectorAll('#audioBars i');bars.forEach((bar,i)=>bar.style.transform=`scaleY(${clamp((rms*25)*(0.5+(i%4)/4),.3,2.2)})`);},100);}catch(_){}}
  async function stopRecording(){
    const ex=state.exam;if(!ex||ex.status!=='recording')return;ex.status='stopped';clearInterval(ex.timer);if(ex.speech){ex.speech.onend=null;try{ex.speech.stop()}catch(_){}ex.speech=null;}clearInterval(ex.analysisTimer);if(ex.audioContext){try{await ex.audioContext.close()}catch(_){}ex.audioContext=null;}
    const duration=Math.max(1,(Date.now()-ex.startedAt)/1000);let blob=null;
    if(ex.recorder&&ex.recorder.state!=='inactive')blob=await new Promise(resolve=>{ex.recorder.onstop=()=>resolve(new Blob(ex.chunks,{type:ex.recorder.mimeType||'audio/webm'}));ex.recorder.stop();});
    if(ex.stream){ex.stream.getTracks().forEach(t=>t.stop());ex.stream=null;}
    ex.audio=blob?{blob,url:URL.createObjectURL(blob)}:null;ex.lastDuration=duration;ex.lastSilence=ex.totalFrames?ex.silenceFrames/ex.totalFrames:0;ex.lastConfidence=ex.confidence.length?ex.confidence.reduce((a,b)=>a+b,0)/ex.confidence.length:null;
  }
  async function submitCurrentPart(){const ex=state.exam;if(ex.status==='recording')await stopRecording();if(ex.status==='preparing'){toast('Hãy bắt đầu nói trước khi nộp.');return;}const box=document.getElementById('transcript');const transcript=(box?.value||ex.finalText||'').trim();if(!transcript){toast('Chưa có bản chép lời. Hãy ghi âm hoặc nhập câu trả lời để nhận góp ý.');box?.focus();return;}const existing=ex.results.findIndex(r=>r.partIndex===ex.partIndex);const previous=existing>=0?ex.results[existing]:null;const result={partIndex:ex.partIndex,transcript,duration:ex.lastDuration||Math.max(10,partMeta[ex.partIndex].seconds-ex.remaining),silenceRatio:ex.lastSilence||0,confidence:ex.lastConfidence,audioUrl:ex.audio?.url||previous?.audioUrl||null};result.analysis=analyzePart(ex.test,ex.partIndex,result);if(previous?.audioUrl&&ex.audio?.url&&previous.audioUrl!==ex.audio.url)URL.revokeObjectURL(previous.audioUrl);if(existing>=0)ex.results[existing]=result;else ex.results.push(result);delete ex.drafts[ex.partIndex];
    if(allRequiredPartsDone(ex)){finishExam();}else{const savedPart=result.partIndex;const target=nextIncompletePart(ex);loadPartRuntime(target);renderExam();toast(`Đã lưu Part ${savedPart+1}. Bạn có thể làm các phần còn lại theo bất kỳ thứ tự nào.`);}
  }
  function resetRuntimeForPart(){const ex=state.exam;clearInterval(ex.timer);ex.status='ready';ex.remaining=partMeta[ex.partIndex].seconds;ex.total=ex.remaining;ex.startedAt=null;ex.finalText='';ex.interimText='';ex.confidence=[];ex.audio=null;ex.lastDuration=null;ex.lastSilence=0;ex.lastConfidence=null;}
  function resetCurrentPart(){const ex=state.exam;cleanupExamRuntime(true);const idx=ex.results.findIndex(r=>r.partIndex===ex.partIndex);if(idx>=0){const [old]=ex.results.splice(idx,1);if(old.audioUrl)URL.revokeObjectURL(old.audioUrl);}const draft=ex.drafts[ex.partIndex];if(draft?.audio?.url)URL.revokeObjectURL(draft.audio.url);delete ex.drafts[ex.partIndex];resetRuntimeForPart();renderExam();}
  function cleanupExamRuntime(preserveState=true){const ex=state.exam;if(!ex)return;clearInterval(ex.timer);clearInterval(ex.analysisTimer);if(ex.speech){ex.speech.onend=null;try{ex.speech.stop()}catch(_){}ex.speech=null;}if(ex.recorder&&ex.recorder.state==='recording'){try{ex.recorder.stop()}catch(_){}}if(ex.stream){ex.stream.getTracks().forEach(t=>t.stop());ex.stream=null;}if(ex.audioContext){try{ex.audioContext.close()}catch(_){}ex.audioContext=null;}document.getElementById('prepOverlay')?.remove();if(!preserveState&&state.view!=='exam')ex.status='stopped';}

  function unicodeWords(text=''){
    try{return (String(text).toLowerCase().match(/[\p{L}]+(?:['’][\p{L}]+)?/gu)||[]);}catch(_){return words(text);}
  }
  function stripAccents(value=''){return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
  function morphologyCandidates(word){
    const w=String(word).toLowerCase().replace(/’/g,"'");const out=new Set([w]);
    if(w.endsWith("'s"))out.add(w.slice(0,-2));
    if(w.endsWith("s'")&&w.length>3)out.add(w.slice(0,-1));
    if(w.endsWith('ies')&&w.length>4)out.add(w.slice(0,-3)+'y');
    if(w.endsWith('ves')&&w.length>4){out.add(w.slice(0,-3)+'f');out.add(w.slice(0,-3)+'fe');}
    if(w.endsWith('es')&&w.length>4){out.add(w.slice(0,-2));out.add(w.slice(0,-1));}
    if(w.endsWith('s')&&w.length>3)out.add(w.slice(0,-1));
    if(w.endsWith('ied')&&w.length>4)out.add(w.slice(0,-3)+'y');
    if(w.endsWith('ed')&&w.length>4){const b=w.slice(0,-2);out.add(b);out.add(b+'e');if(b.length>2&&b.at(-1)===b.at(-2))out.add(b.slice(0,-1));}
    if(w.endsWith('ing')&&w.length>5){const b=w.slice(0,-3);out.add(b);out.add(b+'e');if(b.length>2&&b.at(-1)===b.at(-2))out.add(b.slice(0,-1));}
    if(w.endsWith('ly')&&w.length>4){out.add(w.slice(0,-2));if(w.endsWith('ily'))out.add(w.slice(0,-3)+'y');}
    if(w.endsWith('er')&&w.length>4){out.add(w.slice(0,-2));out.add(w.slice(0,-1));}
    if(w.endsWith('est')&&w.length>5){out.add(w.slice(0,-3));out.add(w.slice(0,-2));}
    if(w.endsWith('ness')&&w.length>6)out.add(w.slice(0,-4));
    if(w.endsWith('ment')&&w.length>6)out.add(w.slice(0,-4));
    return [...out];
  }
  function isKnownEnglishWord(word,topicSet=null){
    const w=String(word).toLowerCase().replace(/’/g,"'");
    if(!w)return true;
    if(/^\d+$/.test(w))return true;
    if(w.length===1)return w==='a'||w==='i';
    if(topicSet&&(topicSet.has(w)||topicSet.has(stem(w))))return true;
    if(OFFLINE_DICT.has(w)||OFFLINE_COMMON.has(w))return true;
    if(/^(?:i|you|we|they|he|she|it)'(?:m|re|ve|ll|d|s|t)$/.test(w))return true;
    if(/^[a-z]+n't$/.test(w)&&OFFLINE_DICT.has(w.slice(0,-3)))return true;
    return morphologyCandidates(w).some(x=>OFFLINE_DICT.has(x)||OFFLINE_COMMON.has(x));
  }
  let spellingBuckets=null;
  function ensureSpellingBuckets(){
    if(spellingBuckets)return spellingBuckets;
    spellingBuckets=new Map();
    for(const w of OFFLINE_DICT){
      if(!/^[a-z]+$/.test(w)||w.length<2||w.length>18)continue;
      const key=`${w[0]}:${w.length}`;
      if(!spellingBuckets.has(key))spellingBuckets.set(key,[]);
      spellingBuckets.get(key).push(w);
    }
    return spellingBuckets;
  }
  function editDistanceLimited(a,b,limit=2){
    a=String(a);b=String(b);if(Math.abs(a.length-b.length)>limit)return limit+1;
    let prev=Array.from({length:b.length+1},(_,i)=>i),prevPrev=null;
    for(let i=1;i<=a.length;i++){
      const cur=[i];let rowMin=cur[0];
      for(let j=1;j<=b.length;j++){
        let v=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
        if(prevPrev&&i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,prevPrev[j-2]+1);
        cur[j]=v;rowMin=Math.min(rowMin,v);
      }
      if(rowMin>limit)return limit+1;
      prevPrev=prev;prev=cur;
    }
    return prev[b.length];
  }
  function spellingSuggestion(word){
    const w=String(word).toLowerCase();if(w.length<3||w.length>18||!/^[a-z]+$/.test(w))return null;
    const buckets=ensureSpellingBuckets();let best=null,bestDist=3,bestCommon=false;
    const firsts=[w[0]];
    for(const first of firsts){
      for(let len=Math.max(2,w.length-2);len<=w.length+2;len++){
        const list=buckets.get(`${first}:${len}`)||[];
        for(const cand of list){
          if(cand===w)continue;
          const d=editDistanceLimited(w,cand,2);if(d>2)continue;
          const common=OFFLINE_COMMON.has(cand);
          if(d<bestDist||(d===bestDist&&common&&!bestCommon)||(d===bestDist&&common===bestCommon&&cand.length<best?.length)){
            best=cand;bestDist=d;bestCommon=common;
          }
        }
      }
    }
    return best?{word:best,distance:bestDist,common:bestCommon}:null;
  }
  function spellReview(text,topicSet=new Set(),quick=false){
    const toks=words(text).map(x=>x.toLowerCase());const checkable=toks.filter(w=>w.length>1&&!/^\d+$/.test(w));
    const unknownFreq={};const forcedFreq={};let known=0;
    for(const w of checkable){
      if(COMMON_MISSPELLINGS[w]){forcedFreq[w]=(forcedFreq[w]||0)+1;continue;}
      if(isKnownEnglishWord(w,topicSet))known++;else unknownFreq[w]=(unknownFreq[w]||0)+1;
    }
    const forced=Object.entries(forcedFreq).map(([original,count])=>({original,count,suggestion:COMMON_MISSPELLINGS[original],distance:1,confidence:'high'}));
    const unknown=Object.entries(unknownFreq).sort((a,b)=>b[1]-a[1]).slice(0,quick?Math.max(0,5-forced.length):Math.max(0,12-forced.length));
    const guessed=unknown.map(([original,count])=>{
      const suggestion=quick?null:spellingSuggestion(original);
      return {original,count,suggestion:suggestion?.word||'',distance:suggestion?.distance??null,confidence:suggestion?(suggestion.distance===1?'high':'medium'):'low'};
    });
    const items=[...forced,...guessed].slice(0,quick?5:12);const unknownCount=checkable.length-known;
    return {knownRatio:checkable.length?known/checkable.length:1,known,total:checkable.length,unknownCount,items};
  }
  function semanticTopicSet(test,partIndex){
    const raw=topicText(test,partIndex);const set=new Set();
    const add=(w)=>{const sw=stem(String(w).toLowerCase());if(sw.length>2&&!stopWords.has(sw)&&!GENERIC_PROMPT_WORDS.has(sw))set.add(sw);};
    words(raw).forEach(add);
    if(partIndex===0)(test.part1?.topics||[]).forEach(t=>words(t.en||'').forEach(add));
    if(partIndex===1)optionSignals(test.part2?.prompt_en||'').forEach(o=>words(o).forEach(add));
    if(partIndex===2)(test.part3?.ideas||[]).forEach(i=>words(i.en||i).forEach(add));
    const seeds=[...set];
    for(const seed of seeds){
      for(const [key,value] of Object.entries(SEMANTIC_FAMILIES)){
        if(seed===stem(key)||value.split(' ').some(v=>stem(v)===seed))value.split(' ').forEach(add);
      }
    }
    return set;
  }
  function relevanceReview(test,partIndex,text){
    const expected=semanticTopicSet(test,partIndex);const answer=new Set(words(text).filter(w=>w.length>2&&!stopWords.has(w)&&!GENERIC_PROMPT_WORDS.has(w)&&!BROAD_RELEVANCE_WORDS.has(w)&&!BROAD_RELEVANCE_WORDS.has(stem(w))).map(stem));
    const matched=[...answer].filter(x=>expected.has(x)&&!BROAD_RELEVANCE_WORDS.has(x));
    const expectedCore=[...expected].slice(0,80);
    const optionList=partIndex===1?optionSignals(test.part2?.prompt_en||''):[];
    const mentionedOptions=optionList.filter(o=>keywordList(o).some(k=>answer.has(k)));
    let score=Math.min(72,matched.length*13);
    if(partIndex===0&&matched.length)score+=/\b(i|my|me|personally|usually|often|sometimes)\b/i.test(text)?12:4;
    if(partIndex===1){score+=mentionedOptions.length*10;if(/\b(best choice|most suitable|would choose|i choose|i prefer)\b/i.test(text))score+=8;}
    if(partIndex===2&&matched.length>=2)score+=10;
    if(/\b(because|since|for example|firstly|secondly|in conclusion)\b/i.test(text))score+=5;
    score=clamp(score,0,100);
    return {score,matched:matched.slice(0,12),expected:expectedCore,mentionedOptions,optionList};
  }
  function jaccardPromptCopy(test,partIndex,text){
    const a=new Set(words(topicText(test,partIndex)).filter(w=>w.length>2&&!stopWords.has(w)).map(stem));
    const b=new Set(words(text).filter(w=>w.length>2&&!stopWords.has(w)).map(stem));
    if(!a.size||!b.size)return 0;let inter=0;for(const x of b)if(a.has(x))inter++;
    return inter/Math.max(1,b.size);
  }
  function looksLikeVerb(word){
    const w=String(word).toLowerCase();if(COMMON_VERBS.has(w))return true;
    return morphologyCandidates(w).some(x=>COMMON_VERBS.has(x));
  }
  function sentenceHasVerb(sentence){return words(sentence).some(looksLikeVerb);}
  function assessInputIntegrity(test,partIndex,text,{quick=false}={}){
    const raw=String(text||'').trim();const toks=words(raw);const wc=toks.length;const unicode=unicodeWords(raw);const normalizedUnicode=unicode.map(stripAccents);
    const topicSet=semanticTopicSet(test,partIndex);const spelling=spellReview(raw,topicSet,quick);const relevance=relevanceReview(test,partIndex,raw);
    const totalChars=Math.max(1,raw.length);const letterChars=(raw.match(/[A-Za-zÀ-ỹ]/g)||[]).length;const symbolRatio=(totalChars-letterChars-(raw.match(/[\s.,!?;:'"-]/g)||[]).length)/totalChars;
    const asciiTokenRatio=unicode.length?unicode.filter(w=>/^[a-z]+(?:['’][a-z]+)?$/i.test(w)).length/unicode.length:1;
    const vietnameseHits=normalizedUnicode.filter(w=>VIETNAMESE_MARKERS.has(w)).length;
    const maxFreq=wc?Math.max(...Object.values(toks.reduce((o,w)=>(o[w]=(o[w]||0)+1,o),{}))):0;
    const repeatRatio=wc?maxFreq/wc:0;const functionRatio=wc?toks.filter(w=>FUNCTION_WORDS.has(w)).length/wc:0;const verbCount=toks.filter(looksLikeVerb).length;
    const vowelWordRatio=wc?toks.filter(w=>w.length<3||/[aeiouy]/.test(w)).length/wc:1;
    const keyboard=/(?:asdf|qwer|zxcv|hjkl|poiuy|lkjhg|mnbv|12345|abcde){1,}/i.test(raw)||/(.)\1{4,}/i.test(raw);
    const promptCopy=jaccardPromptCopy(test,partIndex,raw);const answerCue=/\b(i|my|me|we|our|in my opinion|i think|i would|because|for example)\b/i.test(raw);
    const noVerb=wc>=7&&verbCount===0;const nounSalad=wc>=8&&functionRatio<.11&&verbCount<1;const nonEnglish=(asciiTokenRatio<.72)||(vietnameseHits>=Math.max(2,Math.ceil(unicode.length*.22)));
    const issues=[];const add=(level,title,detail,action)=>issues.push({level,title,detail,action});
    if(wc<4)add('bad','Dữ liệu quá ngắn',`Chỉ có ${wc} từ nên chưa thể xem là một câu trả lời hoàn chỉnh.`,'Viết hoặc nói ít nhất một câu đầy đủ có chủ ngữ và động từ.');
    else if(wc<12)add('warn','Câu trả lời quá ngắn',`Bản nhập mới có ${wc} từ.`,'Mở rộng bằng lý do và một ví dụ hoặc chi tiết cá nhân.');
    if(keyboard)add('bad','Có dấu hiệu gõ ngẫu nhiên', 'Phát hiện chuỗi bàn phím hoặc ký tự lặp bất thường.','Xóa phần gõ thử và nhập lại bằng câu tiếng Anh có nghĩa.');
    if(symbolRatio>.18)add('bad','Quá nhiều ký tự không phải ngôn ngữ',`Tỷ lệ ký tự bất thường khoảng ${Math.round(symbolRatio*100)}%.`,'Chỉ giữ chữ, dấu câu và số thật sự cần thiết.');
    if(nonEnglish)add('bad','Bản nhập có vẻ không chủ yếu bằng tiếng Anh',`Tìm thấy ${vietnameseHits} dấu hiệu từ tiếng Việt hoặc tỷ lệ từ Latin tiếng Anh thấp.`,'Trả lời bằng tiếng Anh; tên riêng tiếng Việt vẫn có thể giữ nguyên.');
    if(spelling.knownRatio<.42&&spelling.total>=6)add('bad','Nhiều từ không nhận diện được',`Chỉ khoảng ${Math.round(spelling.knownRatio*100)}% từ được từ điển tiếng Anh cục bộ nhận diện.`,'Kiểm tra xem có gõ linh tinh, sai chính tả nhiều hoặc nhận dạng giọng nói bị sai.');
    else if(spelling.knownRatio<.72&&spelling.total>=8)add('warn','Có khá nhiều từ cần kiểm tra chính tả',`Khoảng ${spelling.unknownCount}/${spelling.total} từ chưa được từ điển nhận diện.`,'Xem mục chính tả và sửa các từ có gợi ý phù hợp.');
    else if(!nonEnglish&&spelling.items.filter(x=>x.suggestion).length>=2)add('warn','Phát hiện một số lỗi chính tả quen thuộc',`${spelling.items.slice(0,4).map(x=>x.suggestion?`${x.original} → ${x.suggestion}`:x.original).join(' · ')}`,'Sửa các từ chắc chắn sai, nhưng giữ nguyên tên riêng hoặc từ chuyên ngành nếu đúng.');
    if(repeatRatio>.48&&wc>=6)add('bad','Một từ bị lặp quá nhiều',`Một từ chiếm khoảng ${Math.round(repeatRatio*100)}% toàn bài.`,'Không lặp một từ để kéo dài bài; hãy phát triển thành các câu có ý khác nhau.');
    if(vowelWordRatio<.58&&wc>=7)add('bad','Chuỗi từ có cấu tạo bất thường','Nhiều từ không có nguyên âm, giống chuỗi ký tự ngẫu nhiên.','Nhập lại câu tiếng Anh bình thường.');
    if(noVerb)add('bad','Không tìm thấy động từ chính','Một đoạn tiếng Anh tự nhiên cần ít nhất một động từ để diễn đạt hành động hoặc trạng thái.','Dùng cấu trúc rõ: Subject + verb + object/complement.');
    else if(nounSalad)add('bad','Các từ rời rạc, chưa tạo thành câu','Đoạn có nhiều từ nội dung nhưng gần như không có từ chức năng hoặc động từ.','Nối các từ thành câu hoàn chỉnh thay vì liệt kê ngẫu nhiên.');
    const badRelevance=partIndex===0?12:18;const warnRelevance=partIndex===0?30:42;
    if(relevance.score<badRelevance&&wc>=7)add('bad','Câu trả lời gần như không liên quan đến đề',`Mức liên quan ước lượng chỉ ${relevance.score}/100.`,'Đọc lại từ khóa của đề và trả lời trực tiếp đúng chủ đề trước khi mở rộng.');
    else if(relevance.score<warnRelevance&&wc>=7)add('warn','Mức độ liên quan đến đề còn thấp',`Mức liên quan ước lượng ${relevance.score}/100; hệ thống chỉ tìm thấy ít từ/ý cùng chủ đề.`,'Nhắc rõ đối tượng hoặc phương án trong đề, sau đó giải thích lý do.');
    if(promptCopy>.78&&!answerCue&&wc>=6)add('bad','Có vẻ chỉ chép lại đề bài',`Khoảng ${Math.round(promptCopy*100)}% từ nội dung trùng với đề nhưng chưa có dấu hiệu trả lời.`,'Không chép câu hỏi; hãy đưa ra câu trả lời, quan điểm hoặc lựa chọn của mình.');
    let quality=100;
    if(wc<4)quality-=72;else if(wc<12)quality-=28;else if(wc<22)quality-=10;
    if(keyboard)quality-=65;if(symbolRatio>.18)quality-=35;if(nonEnglish)quality-=42;
    if(spelling.total>=6){if(spelling.knownRatio<.42)quality-=45;else if(spelling.knownRatio<.72)quality-=18;}
    if(spelling.items.length)quality-=Math.min(20,spelling.items.length*4);
    if(repeatRatio>.48)quality-=38;if(vowelWordRatio<.58&&wc>=7)quality-=40;if(noVerb||nounSalad)quality-=34;
    if(relevance.score<badRelevance&&wc>=7)quality-=40;else if(relevance.score<warnRelevance&&wc>=7)quality-=20;
    if(promptCopy>.78&&!answerCue)quality-=32;quality=clamp(quality);
    let status='valid',label='Đầu vào có vẻ hợp lệ',scoreCap=10;
    const copiedPrompt=promptCopy>.78&&!answerCue&&wc>=6;
    const severeInvalid=keyboard||copiedPrompt||(spelling.total>=6&&spelling.knownRatio<.32)||nounSalad||(nonEnglish&&vietnameseHits>=2);
    if(wc<4){status='insufficient';label='Chưa đủ dữ liệu để chấm';scoreCap=2.5;}
    else if(severeInvalid||quality<38||issues.filter(x=>x.level==='bad').length>=2){status='invalid';label='Phát hiện đầu vào không hợp lệ hoặc nhập linh tinh';scoreCap=(keyboard||spelling.knownRatio<.42||nounSalad||copiedPrompt)?2:3.5;}
    else if(quality<68||issues.some(x=>x.level==='bad'||x.level==='warn')){
      status='warning';label='Có dấu hiệu cần kiểm tra trước khi chấm';
      const hasBadIssue=issues.some(x=>x.level==='bad');
      if(relevance.score<badRelevance)scoreCap=4.5;
      else if(relevance.score<warnRelevance)scoreCap=6;
      else if(quality<68||hasBadIssue)scoreCap=6.5;
      else scoreCap=8.5;
    }
    const checks=[
      {label:'Độ dài tối thiểu',value:`${wc} từ`,ok:wc>=12},
      {label:'Từ tiếng Anh được nhận diện',value:`${Math.round(spelling.knownRatio*100)}%`,ok:spelling.knownRatio>=.72},
      {label:'Mức liên quan với đề',value:`${relevance.score}/100`,ok:relevance.score>=34},
      {label:'Có cấu trúc câu/động từ',value:verbCount?`${verbCount} tín hiệu động từ`:'Không tìm thấy',ok:verbCount>0},
      {label:'Không có chuỗi gõ ngẫu nhiên',value:keyboard?'Có dấu hiệu bất thường':'Không phát hiện',ok:!keyboard}
    ];
    return {status,label,quality:Math.round(quality),scoreCap,wc,spelling,relevance,issues,checks,metrics:{asciiTokenRatio,nonEnglish,vietnameseHits,repeatRatio,functionRatio,verbCount,vowelWordRatio,symbolRatio,promptCopy}};
  }
  function applySafeSpellingCorrections(text,items=[]){
    let out=String(text);
    for(const item of items){
      if(!item.suggestion||item.distance!==1)continue;
      const re=new RegExp(`\\b${item.original.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\b`,'gi');
      out=out.replace(re,item.suggestion);
    }
    return out;
  }
  function updateInputGuard(){
    const ex=state.exam,box=document.getElementById('transcript'),guard=document.getElementById('inputGuard');if(!ex||!box||!guard)return;
    const text=box.value.trim();if(!text){guard.className='input-guard neutral';guard.innerHTML='<b>Kiểm tra đầu vào cục bộ</b><span>Khi có bản chép lời, web sẽ báo ngay nếu quá ngắn, lạc đề, sai chính tả nhiều hoặc có dấu hiệu nhập linh tinh.</span>';return;}
    const q=assessInputIntegrity(ex.test,ex.partIndex,text,{quick:true});
    const cls=q.status==='valid'?'good':q.status==='warning'||q.status==='insufficient'?'warn':'bad';const top=q.issues.slice(0,2).map(x=>x.title).join(' · ');
    guard.className=`input-guard ${cls}`;guard.innerHTML=`<b>${e(q.label)} · ${q.quality}/100</b><span>${e(top||`Liên quan đề ${q.relevance.score}/100 · nhận diện tiếng Anh ${Math.round(q.spelling.knownRatio*100)}%`)}</span>`;
  }

  function keywordList(text){return [...new Set(words(text).filter(w=>w.length>3&&!stopWords.has(w)).map(stem))];}
  function stem(w){return w.replace(/(ingly|edly|ation|ment|ing|ied|ed|es|s)$/,'');}
  function countKeywordGroups(text,groups){
    const tokenSet=new Set(words(text).map(stem));
    return groups.map(g=>{const label=typeof g==='string'?g:(g?.en||'');const ks=keywordList(label);return {label,hit:ks.length?ks.some(k=>tokenSet.has(k)):false,keywords:ks.slice(0,5)};});
  }
  function optionSignals(prompt=''){
    const raw=String(prompt).replace(/\s+/g,' ').trim();let segment='';
    const among=raw.match(/\b(?:choosing|choose|selecting|deciding) among\s+(.+?)(?:\.\s*(?:Which|What)|\?|$)/i);
    const stated=raw.match(/\bthe options? are\s+(.+?)(?:\.\s*(?:Which|What)|\?|$)/i);
    const suggested=raw.match(/\bthree (?:means|ways|persons|presents|resources|suggestions|options|plans|places|materials).*?:\s*(.+?)(?:\.\s*(?:Which|What)|\?|$)/i);
    const colon=raw.match(/:\s*(.+?)(?:\.\s*(?:Which|What)|\?|$)/i);
    const between=raw.match(/\b(?:choose|select|decide) between\s+(.+?)(?:\.\s*(?:Which|What)|\?|$)/i);
    const considering=raw.match(/\bconsidering\s+(.+?)(?:\.\s*(?:Which|What)|\?|$)/i);
    for(const match of [among,stated,suggested,colon,between,considering]){if(match?.[1]){segment=match[1];break;}}
    if(!segment)return [];
    let parts=segment.split(/\s+-\s+|,|;|\band\b|\bor\b/i).map(x=>x.trim().replace(/^(a|an|the|by|going to|buying|choosing)\s+/i,'').replace(/\s+/g,' ').trim()).filter(x=>x.length>2&&x.length<70);
    parts=parts.filter(x=>!/(there are|three options|best choice|suggested|you are|you want|less suitable|give reasons)/i.test(x));
    if(parts.length>3)parts=parts.slice(0,3);
    return [...new Set(parts.map(x=>x.toLowerCase()))];
  }
  function countMatches(text,re){const flags=re.flags.includes('g')?re.flags:re.flags+'g';return (String(text).match(new RegExp(re.source,flags))||[]).length;}
  function topicText(test,partIndex){
    if(partIndex===0)return (test.part1?.topics||[]).flatMap(t=>[t.en,...(t.questions||[]).map(q=>q.en)]).join(' ');
    if(partIndex===1)return test.part2?.prompt_en||'';
    return [test.part3?.topic_en||'',...(test.part3?.ideas||[]).map(x=>x.en||x)].join(' ');
  }
  function splitSentences(text){
    const cleaned=String(text).replace(/\n+/g,'. ').replace(/\s+/g,' ').trim();if(!cleaned)return [];
    const parts=cleaned.match(/[^.!?]+[.!?]?/g)||[cleaned];return parts.map(x=>x.trim()).filter(Boolean);
  }
  function sentenceDiagnostics(text){
    const sentences=splitSentences(text);const issues=[];const exactFreq={};
    if(sentences.length===1&&words(text).length>35)issues.push({type:'Dấu câu',original:sentences[0].slice(0,180)+(sentences[0].length>180?'…':''),advice:'Bản chép lời gần như chưa có dấu câu. Hãy chia thành các câu ngắn theo từng ý để dễ kiểm tra ngữ pháp và luyện ngắt giọng.'});
    sentences.forEach((sentence,index)=>{
      const wc=words(sentence).length;const key=sentence.toLowerCase().replace(/[^a-z ]/g,'').replace(/\s+/g,' ').trim();if(key)exactFreq[key]=(exactFreq[key]||0)+1;
      if(wc>34)issues.push({type:`Câu ${index+1} quá dài`,original:sentence,advice:'Tách câu tại “because”, “and”, “but” hoặc trước một ý mới. Mục tiêu khoảng 10–25 từ mỗi câu.'});
      if(wc>2&&!sentenceHasVerb(sentence))issues.push({type:`Câu ${index+1} có thể thiếu động từ`,original:sentence,advice:'Kiểm tra cấu trúc chủ ngữ + động từ. Một chuỗi danh từ hoặc tính từ chưa tạo thành câu hoàn chỉnh.'});
      if(wc>0&&wc<=2&&!/^(yes|no|firstly|secondly|thirdly|however|overall|thanks|thank you)$/i.test(sentence.replace(/[.!?]/g,'').trim()))issues.push({type:`Câu ${index+1} quá vụn`,original:sentence,advice:'Ghép mảnh câu này vào câu trước hoặc bổ sung chủ ngữ và động từ.'});
      if(/^\s*(because|although|when|while|if)\b/i.test(sentence)&&!/,/.test(sentence)&&wc<12)issues.push({type:`Câu ${index+1} có thể là mệnh đề phụ đứng một mình`,original:sentence,advice:'Because/Although/When/If thường cần thêm mệnh đề chính để hoàn thành ý.'});
      const doubled=sentence.match(/\b([a-z]+)\s+\1\b/i);if(doubled)issues.push({type:`Câu ${index+1} lặp từ`,original:doubled[0],advice:`Bỏ một từ “${doubled[1]}” hoặc dừng ngắn rồi nói tiếp.`});
      const andCount=countMatches(sentence,/\band\b/gi);if(andCount>=4)issues.push({type:`Câu ${index+1} nối quá nhiều bằng “and”`,original:sentence,advice:'Chia thành 2–3 câu và dùng Firstly, In addition, However hoặc Therefore để quan hệ ý rõ hơn.'});
      if(/\b(because|although|however|therefore)\s*[.!?]?$/i.test(sentence))issues.push({type:`Câu ${index+1} kết thúc bằng từ nối`,original:sentence,advice:'Từ nối này cần có nội dung phía sau. Hãy hoàn thành mệnh đề hoặc bỏ từ nối.'});
    });
    Object.entries(exactFreq).filter(([,n])=>n>=2).slice(0,3).forEach(([sentence,n])=>issues.push({type:'Lặp nguyên câu',original:`“${sentence}” xuất hiện ${n} lần`,advice:'Giữ một lần, sau đó phát triển bằng lý do, ví dụ hoặc cách diễn đạt khác.'}));
    const starters=sentences.map(s=>words(s).slice(0,2).join(' ')).filter(Boolean);const freq={};starters.forEach(x=>freq[x]=(freq[x]||0)+1);Object.entries(freq).filter(([,n])=>n>=3).slice(0,2).forEach(([st,n])=>issues.push({type:'Mở đầu câu bị lặp',original:`“${st}…” xuất hiện ${n} lần`,advice:'Thay đổi cách mở câu: Personally, Another reason is that, For example, As a result, From my point of view…'}));
    return {sentences,issues:issues.slice(0,14)};
  }
  function vocabularyReview(test,partIndex,text){
    const toks=words(text);const topicSet=new Set(keywordList(topicText(test,partIndex)));const freq={};
    toks.filter(w=>w.length>3&&!stopWords.has(w)&&!fillers.includes(w)).forEach(w=>freq[w]=(freq[w]||0)+1);
    const repeated=Object.entries(freq).filter(([w,n])=>n>=3&&!topicSet.has(stem(w))).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([word,count])=>({word,count,advice:`Giữ 1–2 lần, sau đó thay bằng từ đồng nghĩa hoặc đổi cấu trúc câu.`}));
    const upgrades=[];for(const [word,info] of Object.entries(vocabularyUpgradeMap)){if(new RegExp(`\\b${word}\\b`,'i').test(text))upgrades.push({from:word,to:info.to,note:info.note});if(upgrades.length===6)break;}
    const phraseWarnings=[];const thinkCount=countMatches(text,/\bi think\b/gi);if(thinkCount>=3)phraseWarnings.push({phrase:'I think',count:thinkCount,advice:'Luân phiên với “In my opinion”, “From my point of view” hoặc bỏ hẳn khi ý đã rõ.'});
    const lotCount=countMatches(text,/\ba lot of\b/gi);if(lotCount>=3)phraseWarnings.push({phrase:'a lot of',count:lotCount,advice:'Có thể thay bằng “many”, “several”, “a wide range of” hoặc “a great deal of” tùy danh từ.'});
    const becauseCount=countMatches(text,/\bbecause\b/gi);if(becauseCount>=4)phraseWarnings.push({phrase:'because',count:becauseCount,advice:'Luân phiên với “since”, “the main reason is that” hoặc tách thành câu “Therefore,…”.'});
    return {repeated,upgrades,phraseWarnings,uniqueRate:Math.round(uniqueRatio(toks)*100)};
  }
  function applyGrammarRules(text){
    const findings=[];let corrected=text;
    for(const rule of grammarRules){
      rule.re.lastIndex=0;
      corrected=corrected.replace(rule.re,(...args)=>{
        const match=args[0];let suggestion=rule.to;
        try{if(rule.fix)suggestion=rule.fix(...args);}catch(_){suggestion=rule.to;}
        const key=`${match.toLowerCase()}|${String(suggestion).toLowerCase()}`;
        if(!findings.some(x=>x.key===key)&&findings.length<18)findings.push({key,original:match,corrected:String(suggestion),from:rule.from,to:rule.to,explain:rule.explain});
        return suggestion||match;
      });
    }
    return {findings:findings.map(({key,...x})=>x),corrected};
  }
  function buildTaskChecks(test,partIndex,text,coverage,opts=[]){
    const wc=words(text).length;const sentences=splitSentences(text);const lower=text.toLowerCase();const checks=[];
    const reasonHit=/\b(because|since|the reason|this is why|therefore|as a result)\b/i.test(text);
    const exampleHit=/\b(for example|for instance|such as|a clear example|in my case)\b/i.test(text);
    const conclusionHit=/\b(in conclusion|to sum up|in short|overall|in a nutshell|for these reasons)\b/i.test(text);
    if(partIndex===0){
      coverage.forEach((c,i)=>checks.push({label:`Câu ${i+1}: ${c.label}`,hit:c.hit,advice:'Trả lời trực tiếp trước, sau đó thêm lý do và một chi tiết cá nhân.'}));
      const qCount=Math.max(1,coverage.length);checks.push({label:'Mỗi câu được mở rộng, không chỉ trả lời Yes/No',hit:wc/qCount>=11,advice:`Hướng tới khoảng 2–3 câu hoặc 11–20 từ cho mỗi câu hỏi.`});
      checks.push({label:'Có giải thích lý do',hit:reasonHit,advice:'Dùng “because…”, “the main reason is that…” hoặc “this is why…”.'});
      checks.push({label:'Có chi tiết cá nhân hoặc ví dụ',hit:exampleHit||(/\b(i|my|me)\b/i.test(text)&&/\b(usually|often|sometimes|last|every|with|at|in)\b/i.test(text)),advice:'Thêm thời gian, địa điểm, người đi cùng hoặc một trải nghiệm thật.'});
    }else if(partIndex===1){
      const mentioned=opts.filter(o=>keywordList(o).some(k=>new Set(words(text).map(stem)).has(k)));
      checks.push({label:'Nêu rõ lựa chọn tốt nhất',hit:/\b(i think|i would choose|i prefer|best choice|most suitable|my choice)\b/i.test(text)&&mentioned.length>=1,advice:'Mở đầu: “Among the three options, I think … is the best choice.”'});
      const reasonMarkers=countMatches(text,/\b(firstly|secondly|another reason|because|since|the first reason|the second reason)\b/gi);
      checks.push({label:'Có ít nhất hai lý do cho lựa chọn',hit:reasonMarkers>=2||((reasonHit)&&sentences.length>=4),advice:'Dùng Firstly… / Secondly… và giải thích mỗi lý do bằng một câu.'});
      checks.push({label:'Đề cập đủ các phương án',hit:opts.length?mentioned.length>=Math.min(3,opts.length):coverage.filter(x=>x.hit).length>=2,advice:'Nêu ngắn gọn ưu hoặc nhược điểm của từng phương án còn lại.'});
      checks.push({label:'So sánh hoặc bác bỏ phương án còn lại',hit:/\b(however|but|although|less suitable|would not choose|not choose|drawback|disadvantage|too expensive|inconvenient)\b/i.test(text),advice:'Dùng “However, I would not choose … because …”.'});
      checks.push({label:'Có câu kết luận',hit:conclusionHit,advice:'Kết lại: “In short, … is my best choice.”'});
    }else{
      coverage.forEach((c,i)=>checks.push({label:`Ý ${i+1}: ${c.label}`,hit:c.hit,advice:'Nêu ý, giải thích tác động và cho ví dụ ngắn.'}));
      checks.push({label:'Có thêm ý riêng',hit:/\b(in addition|besides|another point|what is more|moreover|i also think|my own idea)\b/i.test(text),advice:'Thêm một ý ngoài mind map bằng “In addition, I believe that…”.'});
      checks.push({label:'Có ví dụ cụ thể',hit:exampleHit,advice:'Dùng “For example…” và nêu một tình huống ngắn, gần gũi.'});
      checks.push({label:'Có kết luận',hit:conclusionHit,advice:'Tóm tắt 2–3 ý chính, không đưa thêm ý mới ở câu cuối.'});
    }
    return checks;
  }
  function buildRetryPlan(test,partIndex,analysis){
    if(partIndex===0){
      const questions=(test.part1?.topics||[]).flatMap(t=>(t.questions||[]).map(q=>q.en));
      return questions.map((q,i)=>`${i+1}. ${q} → Trả lời trực tiếp + because… + một chi tiết/ví dụ.`).slice(0,8);
    }
    if(partIndex===1){
      const opts=analysis.options||optionSignals(test.part2?.prompt_en||'');const label=opts.length?opts.join(' / '):'ba phương án trong đề';
      return [`1. Mở bài: Among ${label}, I think [lựa chọn] is the best choice.`,`2. Lý do 1: Firstly, … This is because …`,`3. Lý do 2: Secondly, … For example, …`,`4. So sánh: The other options are also useful. However, …`,`5. Kết luận: In short, [lựa chọn] is the most suitable option.`];
    }
    const ideas=(test.part3?.ideas||[]).filter(x=>!/your own/i.test(x.en||x)).map(x=>x.en||x);
    return [`1. Mở bài: Nowadays, ${test.part3?.topic_en||'this topic'} is becoming increasingly important.`,...ideas.map((x,i)=>`${i+2}. ${['Firstly','Secondly','Thirdly'][i]||'In addition'}, ${x.toLowerCase()}. Explain why + give a short example.`),`${ideas.length+2}. Ý riêng: In addition, I believe that…`,`${ideas.length+3}. Kết luận: In conclusion, these points show that…`];
  }
  function pronunciationReview(tokens){
    const unique=[...new Set(tokens)];const ed=unique.filter(w=>/ed$/.test(w)).slice(0,8);const ses=unique.filter(w=>/(s|es)$/.test(w)&&w.length>3).slice(0,8);const th=unique.filter(w=>/th/.test(w)).slice(0,8);const stress=unique.filter(w=>w.length>=8||/(tion|sion|ture|ous|ment|ity|graphy|ology)$/.test(w)).slice(0,10);
    const tips=[];if(ed.length)tips.push({title:'Đuôi -ed',words:ed,advice:'Kiểm tra ba cách đọc /t/, /d/, /ɪd/. Không tự động đọc mọi từ thành một âm tiết “ịt”.'});if(ses.length)tips.push({title:'Đuôi -s/-es',words:ses,advice:'Kiểm tra /s/, /z/, /ɪz/ và giữ âm cuối rõ nhưng không kéo dài quá.'});if(th.length)tips.push({title:'Âm /θ/ và /ð/',words:th,advice:'Đặt đầu lưỡi nhẹ giữa hai răng; thổi hơi với /θ/, rung cổ với /ð/.'});if(stress.length)tips.push({title:'Trọng âm từ dài',words:stress,advice:'Nghe mẫu từng từ, đánh dấu âm tiết được nhấn rồi đọc cả cụm thay vì đọc rời từng âm.'});
    return {ed,ses,th,stress,tips};
  }
  function analyzePart(test,partIndex,result){
    const text=result.transcript.trim();const toks=words(text);const wc=toks.length;
    const duration=(result.confidence==null&&Number(result.duration)<=12&&wc>8)?Math.max(10,wc/105*60):Math.max(10,Number(result.duration)||10);
    const wpm=Math.round(wc/(duration/60));const lower=text.toLowerCase();
    const grammarResult=applyGrammarRules(text);const grammar=grammarResult.findings;let corrected=grammarResult.corrected;
    const fillerCount=fillers.reduce((n,f)=>n+(lower.match(new RegExp(`\\b${f.replace(' ', '\\s+')}\\b`,'g'))||[]).length,0);
    const connectorHits=connectors.filter(c=>lower.includes(c));const exampleHit=/\b(for example|for instance|such as|a clear example|in my case)\b/i.test(text);const reasonHit=/\b(because|since|the reason|therefore|as a result|this is why)\b/i.test(text);const conclusionHit=/\b(in conclusion|to sum up|in short|overall|in a nutshell|for these reasons)\b/i.test(text);
    let coverage=[];let opts=[];
    if(partIndex===0)coverage=countKeywordGroups(text,(test.part1?.topics||[]).flatMap(t=>(t.questions||[]).map(q=>q.en)));
    if(partIndex===1){opts=optionSignals(test.part2?.prompt_en||'');coverage=countKeywordGroups(text,opts.length?opts:[test.part2?.prompt_en||'']);}
    if(partIndex===2)coverage=countKeywordGroups(text,(test.part3?.ideas||[]).filter(x=>!/your own/i.test(x.en||x)).map(x=>x.en||x));
    const taskChecks=buildTaskChecks(test,partIndex,text,coverage,opts);const taskRate=taskChecks.length?taskChecks.filter(x=>x.hit).length/taskChecks.length:.6;const coverageRate=coverage.length?coverage.filter(x=>x.hit).length/coverage.length:.65;const lengthScore=clamp(wc/partMeta[partIndex].targetWords*100);
    const integrity=assessInputIntegrity(test,partIndex,text);const spelling=integrity.spelling;
    const sentenceReview=sentenceDiagnostics(text);const vocabReview=vocabularyReview(test,partIndex,text);const pronReview=pronunciationReview(toks);
    let content=clamp(coverageRate*34+taskRate*25+lengthScore*.12+integrity.relevance.score*.20+(reasonHit?5:0)+(exampleHit?4:0));
    let fluency=84;if(wpm<75)fluency-=Math.min(34,(75-wpm)*.75);if(wpm>160)fluency-=Math.min(28,(wpm-160)*.55);fluency-=result.silenceRatio*30;fluency-=Math.min(22,fillerCount*3.5);fluency=clamp(fluency);
    let grammarScore=clamp(94-Math.min(52,grammar.length*5.8)-Math.min(15,sentenceReview.issues.length*1.8)-Math.min(16,spelling.unknownCount*1.8)-(wc<35?6:0));
    let vocab=clamp(43+vocabReview.uniqueRate*.34+spelling.knownRatio*17+Math.min(15,connectorHits.length*2.4)+(exampleHit?4:0)-Math.min(14,vocabReview.repeated.length*3)-Math.min(8,vocabReview.phraseWarnings.length*2));
    let pronunciation=result.confidence==null?clamp(73-result.silenceRatio*12):clamp(46+result.confidence*49-result.silenceRatio*10);
    let organization=clamp(34+taskRate*29+integrity.relevance.score*.12+Math.min(17,connectorHits.length*4)+(conclusionHit?7:0)+(exampleHit?3:0));
    if(integrity.status==='invalid'||integrity.status==='insufficient'){
      content=Math.min(content,integrity.status==='invalid'?20:15);fluency=Math.min(fluency,35);grammarScore=Math.min(grammarScore,38);vocab=Math.min(vocab,30);organization=Math.min(organization,22);pronunciation=Math.min(pronunciation,55);
    }else if(integrity.status==='warning'){
      content=Math.min(content,integrity.relevance.score<20?38:62);organization=Math.min(organization,68);
    }
    let score=clamp(content*.27+fluency*.16+grammarScore*.18+vocab*.14+pronunciation*.09+organization*.16)/10;
    score=Math.min(score,integrity.scoreCap);
    const positives=[];const improvements=[];
    for(const issue of integrity.issues){improvements.push({priority:issue.level==='bad'?0:1,title:issue.title,detail:issue.detail,action:issue.action});}
    const scorable=integrity.status==='valid'||integrity.status==='warning';
    if(integrity.status==='valid')positives.push(`Bộ lọc đầu vào xác nhận bản trả lời có cấu trúc tiếng Anh và liên quan đến đề ở mức ${integrity.relevance.score}/100.`);
    if(scorable&&wc>=partMeta[partIndex].targetWords*.75)positives.push(`Độ dài khá phù hợp: ${wc} từ trong ${formatTime(duration)}.`);else if(wc>=4)improvements.push({priority:1,title:'Bài nói còn ngắn',detail:`Ngọc mới nói khoảng ${wc} từ. Với phần này nên hướng tới ít nhất ${Math.round(partMeta[partIndex].targetWords*.75)}–${partMeta[partIndex].targetWords+40} từ.`,action:'Mỗi ý thêm một câu giải thích “because…” và một ví dụ ngắn “for example…”.'});
    if(scorable&&taskRate>=.72)positives.push(`Đã hoàn thành ${taskChecks.filter(x=>x.hit).length}/${taskChecks.length} mục trong bảng yêu cầu của phần thi.`);else{const missed=taskChecks.filter(x=>!x.hit).slice(0,4);improvements.push({priority:1,title:'Chưa đáp ứng đủ yêu cầu của đề',detail:`Còn thiếu hoặc chưa rõ: ${missed.map(x=>x.label).join(' · ')||'một số mục quan trọng'}.`,action:'Dùng bảng kiểm bên dưới, hoàn thành từng mục rồi mới chuyển sang ý tiếp theo.'});}
    if(scorable&&reasonHit)positives.push('Có giải thích lý do, giúp ý không bị dừng ở mức liệt kê.');else if(wc>=4)improvements.push({priority:1,title:'Cần giải thích “vì sao”',detail:'Chưa có tín hiệu lý do rõ như because, since hoặc the main reason is that.',action:'Sau mỗi ý chính, thêm một câu bắt đầu bằng “This is because…”.'});
    if(scorable&&exampleHit)positives.push('Có ví dụ hoặc chi tiết minh họa.');else if(wc>=8)improvements.push({priority:2,title:'Thiếu ví dụ cụ thể',detail:'Ví dụ giúp bài nói tự nhiên và chứng minh Ngọc biết phát triển ý.',action:'Thêm “For example, in my case…” rồi nói một tình huống cụ thể trong một câu.'});
    if(partIndex>0&&scorable&&conclusionHit)positives.push('Có câu kết luận để khép lại bài nói.');else if(partIndex>0&&wc>=8)improvements.push({priority:2,title:'Kết bài chưa rõ',detail:'Part 2 và Part 3 nên có một câu khép lại để bài nói trọn vẹn.',action:'Dùng “In short, … is my best choice.” hoặc “In conclusion, these are the main reasons why…”.'});
    if(scorable&&connectorHits.length>=3)positives.push(`Liên kết ý khá tốt với: ${connectorHits.slice(0,5).join(', ')}.`);else if(wc>=12)improvements.push({priority:2,title:'Chuyển ý còn ít',detail:'Người nghe chưa được báo hiệu rõ khi Ngọc chuyển sang lý do, ví dụ, đối lập hoặc kết luận.',action:'Ưu tiên 4 từ nối an toàn: Firstly, Secondly, However, In conclusion.'});
    if(scorable&&wpm>=80&&wpm<=150)positives.push(`Tốc độ khoảng ${wpm} từ/phút, nằm trong vùng dễ nghe.`);else if(result.confidence!=null||result.audioUrl)improvements.push({priority:2,title:wpm<80?'Tốc độ hơi chậm':'Tốc độ hơi nhanh',detail:`Tốc độ ước lượng là ${wpm} từ/phút.`,action:wpm<80?'Luyện theo cụm 4–7 từ và không dừng sau từng từ.':'Chậm lại ở từ khóa, kết thúc câu rõ và nghỉ ngắn giữa các ý.'});
    if(result.silenceRatio>.28)improvements.push({priority:2,title:'Khoảng lặng khá nhiều',detail:`Ước lượng khoảng ${Math.round(result.silenceRatio*100)}% thời gian là khoảng lặng hoặc âm lượng rất nhỏ.`,action:'Chuẩn bị 3–5 từ khóa trước khi nói; khi bí, dùng một câu câu giờ tự nhiên rồi tiếp tục.'});
    if(fillerCount>2)improvements.push({priority:2,title:'Từ đệm lặp lại',detail:`Phát hiện khoảng ${fillerCount} lần dùng từ đệm như “um/uh/well/you know”.`,action:'Thay từ đệm bằng khoảng dừng im lặng ngắn hoặc dùng “Let me think for a moment.” tối đa một lần.'});
    if(grammar.length===0&&scorable)positives.push('Không phát hiện mẫu lỗi ngữ pháp phổ biến trong bộ kiểm tra cục bộ.');else if(grammar.length)improvements.push({priority:1,title:`Có ${grammar.length} mẫu ngữ pháp/collocation cần xem lại`,detail:'Các lỗi được liệt kê theo cụm thực tế bên dưới, kèm câu sửa và giải thích tiếng Việt.',action:'Đọc câu sửa thành tiếng 3 lần, sau đó nói lại cả ý mà không nhìn.'});
    if(spelling.items.length)improvements.push({priority:1,title:`Có ${spelling.items.length} từ cần kiểm tra chính tả`,detail:spelling.items.slice(0,6).map(x=>x.suggestion?`${x.original} → ${x.suggestion}`:x.original).join(' · '),action:'Chỉ sửa khi gợi ý đúng với ý định; tên riêng có thể bỏ qua.'});
    if(vocabReview.repeated.length)improvements.push({priority:3,title:'Một số từ nội dung bị lặp',detail:vocabReview.repeated.map(x=>`${x.word} (${x.count} lần)`).join(' · '),action:'Chỉ thay 1–2 lần bằng từ đồng nghĩa phù hợp; không cố dùng từ quá khó.'});
    if(sentenceReview.issues.length)improvements.push({priority:2,title:'Cần kiểm tra cấu trúc câu và ngắt ý',detail:`Phát hiện ${sentenceReview.issues.length} điểm có thể là câu vụn, thiếu động từ, quá dài hoặc bị lặp.`,action:'Mỗi câu nên có chủ ngữ + động từ và chỉ mang một ý chính.'});
    corrected=applySafeSpellingCorrections(corrected,spelling.items);corrected=cleanTranscript(corrected);
    const uniqueImp=[];const seenImp=new Set();for(const x of improvements.sort((a,b)=>(a.priority??9)-(b.priority??9))){const k=x.title.toLowerCase();if(!seenImp.has(k)){seenImp.add(k);uniqueImp.push(x);}}
    const difficult=pronReview.stress;const finalSounds=[...new Set([...pronReview.ed,...pronReview.ses])].slice(0,12);
    const analysis={score:Number(score.toFixed(1)),metrics:{content:Math.round(content),fluency:Math.round(fluency),grammar:Math.round(grammarScore),vocabulary:Math.round(vocab),pronunciation:Math.round(pronunciation),organization:Math.round(organization)},stats:{wc,wpm,unique:vocabReview.uniqueRate,fillerCount,silence:Math.round(result.silenceRatio*100),coverage:Math.round(coverageRate*100),taskCompletion:Math.round(taskRate*100),sentences:sentenceReview.sentences.length,relevance:integrity.relevance.score,inputQuality:integrity.quality,knownEnglish:Math.round(spelling.knownRatio*100)},coverage,taskChecks,grammar,spelling,integrity,positives,improvements:uniqueImp.slice(0,16),corrected,difficult,finalSounds,sentenceIssues:sentenceReview.issues,vocabulary:vocabReview,pronunciationTips:pronReview.tips,options:opts};
    analysis.retryPlan=buildRetryPlan(test,partIndex,analysis);return analysis;
  }
  function cleanTranscript(text){
    let s=String(text).replace(/\b(um+|uh+|erm+|hmm+)\b[, ]*/gi,'').replace(/\s+/g,' ').trim();if(!s)return s;
    s=s.charAt(0).toUpperCase()+s.slice(1);if(!/[.!?]$/.test(s))s+='.';return s;
  }


  function aiTaskFor(test,partIndex){
    if(partIndex===0){
      const requirements=(test.part1?.topics||[]).flatMap(topic=>(topic.questions||[]).map(q=>({en:q.en,vi:q.vi||'',topic:topic.en||''})));
      return {title:test.title,type:'VSTEP Speaking Part 1 - Social Interaction',prompt_en:promptText(test,0),prompt_vi:(test.part1?.topics||[]).flatMap(topic=>(topic.questions||[]).map(q=>q.vi||'')).filter(Boolean).join(' | '),requirements};
    }
    if(partIndex===1){
      return {title:test.title,type:'VSTEP Speaking Part 2 - Solution Discussion',prompt_en:test.part2?.prompt_en||'',prompt_vi:test.part2?.prompt_vi||'',requirements:[
        {en:'State one clear best choice',vi:'Nêu rõ một phương án tốt nhất'},
        {en:'Give at least two developed reasons',vi:'Đưa ra ít nhất hai lý do có phát triển'},
        {en:'Discuss why the other options are less suitable',vi:'Giải thích vì sao các phương án còn lại kém phù hợp'},
        {en:'Finish with a clear conclusion',vi:'Kết thúc bằng một kết luận rõ ràng'}
      ]};
    }
    return {title:test.title,type:'VSTEP Speaking Part 3 - Topic Development',prompt_en:promptText(test,2),prompt_vi:[test.part3?.topic_vi||'',...(test.part3?.ideas||[]).map(x=>x.vi||''),...(test.part3?.followups||[]).map(x=>x.vi||'')].filter(Boolean).join(' | '),requirements:[
      ...(test.part3?.ideas||[]).map(x=>({en:x.en,vi:x.vi||''})),
      ...(test.part3?.followups||[]).map(x=>({en:`Answer follow-up: ${x.en}`,vi:x.vi||''}))
    ]};
  }
  async function requestAiReview(report,part){
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),55000);
    try{
      const response=await fetch(AI_ENDPOINT,{method:'POST',headers:{'content-type':'application/json'},signal:controller.signal,body:JSON.stringify({
        text:part.transcript,part:`part${part.partIndex+1}`,task:aiTaskFor(report.testSnapshot||getTest(report.testId),part.partIndex),duration:Number(part.duration)||0,silenceRatio:Number(part.silenceRatio)||0,recognitionConfidence:part.confidence??null,offline:{score:part.analysis?.score,integrity:part.analysis?.integrity?.status,relevance:part.analysis?.integrity?.relevance?.score,wpm:part.analysis?.stats?.wpm}
      })});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.detail||data.error||`AI HTTP ${response.status}`);
      return data;
    }finally{clearTimeout(timeout);}
  }
  function aiAverage(parts,key){const values=parts.map(p=>Number(p.aiReview?.scores?.[key])).filter(Number.isFinite);return values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length*10)/10:null;}
  function syncAiSummary(report){
    const done=report.parts.filter(p=>p.aiStatus==='done'&&p.aiReview);
    report.aiDone=done.length;report.aiTotal=report.parts.length;
    if(!done.length){report.aiScore=null;report.aiMetrics=null;return;}
    report.aiScore=aiAverage(done,'total');
    report.aiMetrics={task:aiAverage(done,'task'),coherence:aiAverage(done,'coherence'),vocabulary:aiAverage(done,'vocabulary'),grammar:aiAverage(done,'grammar'),fluency:aiAverage(done,'fluency')};
    report.aiLevel=report.aiScore>=8?'AI đánh giá: gần mục tiêu B2':report.aiScore>=6.5?'AI đánh giá: đang tiến tới B2':report.aiScore>=5?'AI đánh giá: nền B1, cần phát triển thêm':'AI đánh giá: cần củng cố nền tảng';
  }
  function updateHistoryReport(report){
    const list=getHistory();const compact=JSON.parse(JSON.stringify(report,(k,v)=>k==='audioUrl'?null:v));const index=list.findIndex(x=>x.id===report.id);if(index>=0)list[index]=compact;else list.unshift(compact);localStorage.setItem('ngoc-vstep-history',JSON.stringify(list.slice(0,30)));
  }
  async function startAiReviews(report,onlyPartIndex=null){
    if(!report||report.aiRunning)return;report.aiRunning=true;
    const targets=report.parts.filter(p=>onlyPartIndex===null||p.partIndex===Number(onlyPartIndex));
    targets.forEach(p=>{p.aiStatus='pending';p.aiError='';});syncAiSummary(report);updateHistoryReport(report);if(state.view==='report')renderReport();
    for(const part of targets){
      try{part.aiReview=await requestAiReview(report,part);part.aiStatus='done';part.aiError='';}
      catch(error){part.aiStatus='error';part.aiError=error?.name==='AbortError'?'AI phản hồi quá lâu. Hãy bấm chấm lại.':String(error?.message||error||'Không kết nối được AI.');}
      syncAiSummary(report);updateHistoryReport(report);if(state.view==='report'&&state.report?.id===report.id)renderReport();
    }
    report.aiRunning=false;syncAiSummary(report);updateHistoryReport(report);if(state.view==='report'&&state.report?.id===report.id)renderReport();
  }
  function aiReviewHtml(p){
    if(p.aiStatus==='pending')return `<div class="ai-review-box pending"><div class="ai-review-head"><span class="ai-spark">✦</span><div><b>AI đang đọc kỹ Part ${p.partIndex+1}</b><small>Đang kiểm tra đúng đề, lỗi câu, cách diễn đạt và tạo bản nói lại B1–B2.</small></div></div><div class="ai-loading"><i></i><i></i><i></i></div></div>`;
    if(p.aiStatus==='error')return `<div class="ai-review-box error"><div class="ai-review-head"><span class="ai-spark">!</span><div><b>AI chưa chấm được phần này</b><small>${e(p.aiError||'Không kết nối được AI. Bộ chấm offline bên dưới vẫn hoạt động đầy đủ.')}</small></div></div><button class="btn secondary" data-retry-ai="${p.partIndex}">Chấm lại bằng AI</button></div>`;
    const a=p.aiReview;if(!a)return `<div class="ai-review-box idle"><div class="ai-review-head"><span class="ai-spark">✦</span><div><b>Chưa có nhận xét AI</b><small>Bộ chấm offline bên dưới vẫn sẵn sàng.</small></div></div><button class="btn secondary" data-retry-ai="${p.partIndex}">Chấm phần này bằng AI</button></div>`;
    const validity=a.validity||{};const validityClass=validity.status==='valid'?'good':validity.status==='warning'?'warn':'bad';
    const coverage=(a.coverage||[]).map(x=>`<div class="check-row ${x.met?'hit':'miss'}"><span class="check-icon">${x.met?'✓':'!'}</span><div><b>${e(x.en||x.vi||'Yêu cầu')}</b>${x.vi?`<small>${e(x.vi)}</small>`:''}${x.note?`<small>${e(x.note)}</small>`:''}</div></div>`).join('');
    const errors=(a.errors||[]).map((x,i)=>`<div class="ai-error-card"><div class="ai-error-top"><span>${i+1}</span><b>${e(x.category||'Language')}</b></div><div class="correction"><del>${e(x.original||'')}</del><span class="arrow">→</span><ins>${e(x.suggestion||'')}</ins></div>${x.vi?`<p><b>Giải thích:</b> ${e(x.vi)}</p>`:''}${x.en?`<small>${e(x.en)}</small>`:''}</div>`).join('');
    const strengths=(a.strengths||[]).map(x=>`<li>${e(x)}</li>`).join('');const improvements=(a.improvements||[]).map(x=>`<li>${e(x)}</li>`).join('');
    const outline=(a.retryOutline||[]).map(x=>`<div>${e(x)}</div>`).join('');const pronunciation=(a.pronunciationCautions||[]).map(x=>`<div class="feedback-item"><b>${e(x.word||x)}</b>${x.reason?`<p>${e(x.reason)}</p>`:''}</div>`).join('');
    return `<section class="ai-review-box done"><div class="ai-review-head"><span class="ai-spark">✦</span><div><b>AI sửa chi tiết · ${e(a.model||'AI')}</b><small>Đánh giá dựa trên đề bài, bản chép lời và dữ liệu thời lượng; không nghe trực tiếp từng âm.</small></div><span class="ai-total">${Number(a.scores?.total||0).toFixed(1)}/10</span></div><div class="ai-validity ${validityClass}"><b>${e(validity.label||'Kiểm tra đầu vào')}</b><span>${e(validity.explanation||'')}</span></div><div class="ai-score-grid">${['task','coherence','vocabulary','grammar','fluency'].map(k=>`<div><small>${({task:'Đúng & đủ ý',coherence:'Mạch lạc',vocabulary:'Từ vựng',grammar:'Ngữ pháp',fluency:'Độ trôi chảy'})[k]}</small><b>${Number(a.scores?.[k]||0).toFixed(1)}</b></div>`).join('')}</div><div class="ai-two-col"><div><h4>Điểm làm tốt</h4><ul>${strengths||'<li>AI chưa xác định được điểm mạnh rõ ràng.</li>'}</ul></div><div><h4>Cần cải thiện</h4><ul>${improvements||'<li>Không có góp ý lớn.</li>'}</ul></div></div><h4>Độ bao phủ yêu cầu</h4><div class="checklist">${coverage||'<p class="muted">Không có yêu cầu tách riêng.</p>'}</div><h4>Lỗi cụ thể và cách sửa</h4><div class="ai-error-list">${errors||'<div class="feedback-item"><span class="tag good">ỔN</span><span>AI không phát hiện lỗi đáng kể cần liệt kê.</span></div>'}</div><h4>Bản sửa giữ nguyên ý của Ngọc</h4><div class="transcript-read corrected-read">${e(a.correctedEnglish||p.transcript)}</div><button class="btn ghost" data-copy-ai-corrected="${p.partIndex}">Sao chép bản sửa</button><h4>Bản nói tự nhiên hơn ở mức B1–B2</h4><div class="transcript-read ai-natural-read">${e(a.naturalB1B2||a.correctedEnglish||p.transcript)}</div><button class="btn ghost" data-copy-ai-natural="${p.partIndex}">Sao chép bản B1–B2</button>${a.translationVi?`<details class="sample-details"><summary class="btn secondary">Xem bản dịch tiếng Việt của bản nói tốt hơn</summary><div class="transcript-read sample-answer">${e(a.translationVi)}</div></details>`:''}${outline?`<h4>Dàn ý nói lại</h4><div class="retry-plan">${outline}</div>`:''}${pronunciation?`<h4>Từ nên tự kiểm tra phát âm</h4><p class="muted">AI chỉ cảnh báo từ dễ phát âm sai; không kết luận Ngọc đã phát âm sai vì AI đang chấm bản chép lời.</p>${pronunciation}`:''}<div class="ai-review-footer"><button class="btn secondary" data-retry-ai="${p.partIndex}">Chấm lại phần này</button></div></section>`;
  }

  function finishExam(){
    const ex=state.exam;ex.results.sort((a,b)=>a.partIndex-b.partIndex);const analyses=ex.results.map(r=>r.analysis);const avg=k=>Math.round(analyses.reduce((sum,a)=>sum+(a.metrics?.[k]??50),0)/Math.max(1,analyses.length));
    const metrics={content:avg('content'),fluency:avg('fluency'),grammar:avg('grammar'),vocabulary:avg('vocabulary'),pronunciation:avg('pronunciation'),organization:avg('organization')};
    const score=analyses.reduce((sum,a)=>sum+Number(a.score||0),0)/Math.max(1,analyses.length);const invalidCount=analyses.filter(a=>['invalid','insufficient'].includes(a.integrity?.status)).length;const warningCount=analyses.filter(a=>a.integrity?.status==='warning').length;
    const level=invalidCount?`Có ${invalidCount} phần không đủ điều kiện chấm`:(score>=8?'Tốt – gần mục tiêu B2':score>=6.5?'Khá – đang tiến tới B2':score>=5?'Đạt nền B1, cần phát triển thêm':'Cần củng cố nền tảng');
    state.report={id:Date.now(),date:new Date().toISOString(),testId:ex.test.id,title:ex.test.title,titleVi:ex.test.title_vi,score:Number(score.toFixed(1)),level,metrics,invalidCount,warningCount,parts:ex.results.map(r=>({...r,audioBlob:undefined,aiStatus:'pending',aiReview:null,aiError:''})),source:ex.test.source,testSnapshot:ex.test,engine:'hybrid-ai-offline-v7',aiRunning:false,aiDone:0,aiTotal:ex.results.length};saveHistory(state.report);state.view='report';navActive('history');render();setTimeout(()=>startAiReviews(state.report),80);
  }
  function renderReport(){
    const r=state.report;if(!r){setView('history');return;}const allWords=r.parts.reduce((n,p)=>n+(p.analysis?.stats?.wc||0),0);const avgWpm=Math.round(r.parts.reduce((n,p)=>n+(p.analysis?.stats?.wpm||0),0)/Math.max(1,r.parts.length));const org=r.metrics.organization??Math.round(r.parts.reduce((n,p)=>n+(p.analysis?.metrics?.organization||50),0)/Math.max(1,r.parts.length));const test=r.testSnapshot||getTest(r.testId)||state.selectedTest;const displayScore=Number(r.aiScore??r.score);const displayLevel=r.aiLevel||r.level;const aiSummary=r.aiMetrics?`<article class="ai-summary card"><div><span class="eyebrow">TỔNG HỢP AI</span><h2>${Number(r.aiScore).toFixed(1)}/10</h2><p>${e(r.aiLevel||'')}</p></div><div class="ai-summary-metrics"><span>Đúng ý <b>${Number(r.aiMetrics.task||0).toFixed(1)}</b></span><span>Mạch lạc <b>${Number(r.aiMetrics.coherence||0).toFixed(1)}</b></span><span>Từ vựng <b>${Number(r.aiMetrics.vocabulary||0).toFixed(1)}</b></span><span>Ngữ pháp <b>${Number(r.aiMetrics.grammar||0).toFixed(1)}</b></span><span>Trôi chảy <b>${Number(r.aiMetrics.fluency||0).toFixed(1)}</b></span></div></article>`:`<article class="ai-summary card pending"><div><span class="eyebrow">TỔNG HỢP AI</span><h2>Đang chấm ${r.aiDone||0}/${r.aiTotal||r.parts.length} phần</h2><p>Bộ chấm offline đã có kết quả ngay; AI đang sửa sâu từng phần.</p></div></article>`;
    const invalidNotice=r.invalidCount?`<article class="quality-global bad card"><b>⚠ Có ${r.invalidCount} phần không đủ điều kiện chấm bình thường</b><span>Điểm của những phần này đã bị giới hạn vì web phát hiện nhập linh tinh, không phải tiếng Anh, chép lại đề hoặc gần như không liên quan.</span></article>`:'';
    app.innerHTML=`<section class="shell report-wrap"><article class="report-hero card"><div class="big-score">${displayScore.toFixed(1)}</div><div><span class="eyebrow">BÁO CÁO AI + OFFLINE</span><h1>${e(r.title)}</h1><p>${new Date(r.date).toLocaleString('vi-VN')} · ${allWords} từ · trung bình ${avgWpm} từ/phút</p></div><span class="level-pill">${e(displayLevel)}</span></article>${invalidNotice}<article class="free-note card hybrid-note"><b>✦ AI sửa sâu, bộ chấm offline làm dự phòng</b><span>AI kiểm tra đúng đề, độ phát triển ý, lỗi câu và cách diễn đạt. Bộ lọc nhập linh tinh, từ điển, ngữ pháp cơ bản và báo cáo offline vẫn chạy ngay cả khi AI lỗi hoặc mất kết nối.</span></article>${aiSummary}<div class="score-grid six">${metricCard('Nội dung',r.metrics.content)}${metricCard('Trôi chảy',r.metrics.fluency)}${metricCard('Ngữ pháp',r.metrics.grammar)}${metricCard('Từ vựng',r.metrics.vocabulary)}${metricCard('Bố cục',org)}${metricCard('Phát âm*',r.metrics.pronunciation)}</div><div class="report-layout"><div>${r.parts.map(p=>partReportHtml(p,test)).join('')}</div><aside class="sticky-side"><article class="side-card card"><h3>Ưu tiên luyện tiếp</h3>${topActions(r).map((x,i)=>`<div class="feedback-item"><b>${i+1}. ${e(x.title)}</b><p>${e(x.action)}</p></div>`).join('')||'<p class="muted">Hãy làm lại bài và giữ các điểm mạnh hiện có.</p>'}</article><article class="side-card card"><h3>Cách dùng góp ý</h3><div class="stat-row"><span>1</span><b>Sửa đầu vào không hợp lệ</b></div><div class="stat-row"><span>2</span><b>Sửa lỗi câu và chính tả</b></div><div class="stat-row"><span>3</span><b>Nói lại theo dàn ý</b></div><div class="stat-row"><span>4</span><b>So sánh hai báo cáo</b></div></article><article class="side-card card"><h3>Thao tác</h3><div style="display:grid;gap:8px"><button class="btn primary" id="retryTest">Làm lại đề này</button><button class="btn secondary" id="exportReport">Xuất báo cáo TXT</button><button class="btn ghost" data-view="tests">Chọn đề khác</button></div></article><p class="source-note">*Phát âm vẫn chỉ là gợi ý tự kiểm tra. AI đang đọc bản chép lời và dữ liệu thời lượng, không nghe trực tiếp đủ chi tiết để kết luận chính xác từng âm.</p></aside></div></section>`;
    document.getElementById('retryTest').onclick=()=>{state.selectedTest=test;state.view='setup';render();};document.getElementById('exportReport').onclick=()=>download(`Bao_cao_Speaking_${r.testId}.txt`,reportText(r));
    document.querySelectorAll('[data-speak-word]').forEach(b=>b.onclick=()=>speak(b.dataset.speakWord));
    document.querySelectorAll('[data-copy-corrected]').forEach(b=>b.onclick=async()=>{const part=r.parts.find(x=>x.partIndex===+b.dataset.copyCorrected);await navigator.clipboard.writeText(part.analysis.corrected);toast('Đã sao chép bản chỉnh sửa.');});
    document.querySelectorAll('[data-copy-plan]').forEach(b=>b.onclick=async()=>{const part=r.parts.find(x=>x.partIndex===+b.dataset.copyPlan);await navigator.clipboard.writeText((part.analysis.retryPlan||[]).join('\n'));toast('Đã sao chép dàn ý luyện lại.');});
    document.querySelectorAll('[data-retry-ai]').forEach(b=>b.onclick=()=>startAiReviews(r,+b.dataset.retryAi));
    document.querySelectorAll('[data-copy-ai-corrected]').forEach(b=>b.onclick=async()=>{const part=r.parts.find(x=>x.partIndex===+b.dataset.copyAiCorrected);await navigator.clipboard.writeText(part.aiReview?.correctedEnglish||part.transcript);toast('Đã sao chép bản AI sửa.');});
    document.querySelectorAll('[data-copy-ai-natural]').forEach(b=>b.onclick=async()=>{const part=r.parts.find(x=>x.partIndex===+b.dataset.copyAiNatural);await navigator.clipboard.writeText(part.aiReview?.naturalB1B2||part.aiReview?.correctedEnglish||part.transcript);toast('Đã sao chép bản nói B1–B2.');});
  }
  function metricCard(name,value){value=Math.round(Number(value)||0);return `<article class="metric card"><small>${name}</small><b>${value}/100</b><div class="metric-track"><i style="width:${clamp(value)}%"></i></div></article>`;}
  function partReportHtml(p,test){
    const a=p.analysis||{};const stats=a.stats||{};const taskChecks=a.taskChecks||[];const positives=a.positives||[];const improvements=a.improvements||[];const grammar=a.grammar||[];const spelling=a.spelling||{items:[],knownRatio:1};const integrity=a.integrity||{status:'valid',label:'Báo cáo cũ',quality:70,relevance:{score:stats.relevance||0,matched:[]},checks:[],issues:[],scoreCap:10};const sentenceIssues=a.sentenceIssues||[];const vocab=a.vocabulary||{repeated:[],upgrades:[],phraseWarnings:[]};const pronunciationTips=a.pronunciationTips||[];const retryPlan=a.retryPlan||[];const partData=test?.[partMeta[p.partIndex].key]||{};const sample=partData.sample_en||'';const sampleVi=partData.sample_vi||'';
    const statusClass=integrity.status==='valid'?'good':integrity.status==='warning'||integrity.status==='insufficient'?'warn':'bad';
    const integrityChecks=(integrity.checks||[]).map(x=>`<div class="quality-check ${x.ok?'ok':'fail'}"><span>${x.ok?'✓':'!'}</span><div><b>${e(x.label)}</b><small>${e(x.value)}</small></div></div>`).join('');
    const integrityIssues=(integrity.issues||[]).map(x=>`<div class="feedback-item"><span class="tag ${x.level==='bad'?'bad':'warn'}">${x.level==='bad'?'CẢNH BÁO':'CẦN KIỂM TRA'}</span><b>${e(x.title)}</b><p>${e(x.detail)}</p><div class="correction"><b>Cách xử lý:</b> ${e(x.action)}</div></div>`).join('');
    const checklistHtml=taskChecks.length?`<div class="checklist">${taskChecks.map(x=>`<div class="check-row ${x.hit?'hit':'miss'}"><span class="check-icon">${x.hit?'✓':'!'}</span><div><b>${e(x.label)}</b>${x.hit?'<small>Đã có tín hiệu trong bài nói.</small>':`<small>${e(x.advice||'Cần bổ sung rõ hơn.')}</small>`}</div></div>`).join('')}</div>`:'<p class="muted">Báo cáo cũ chưa có bảng kiểm chi tiết.</p>';
    const grammarHtml=grammar.length?grammar.map(g=>`<div class="feedback-item"><span class="tag bad">LỖI NGỮ PHÁP/CỤM TỪ</span><div class="correction"><del>${e(g.original||g.from)}</del><span class="arrow">→</span><ins>${e(g.corrected||g.to)}</ins></div><p>${e(g.explain)}</p><small class="mini-note">Kiểm tra cả câu đầy đủ; quy tắc chỉ thay phần mà hệ thống nhận diện tương đối chắc chắn.</small></div>`).join(''):`<div class="feedback-item"><span class="tag good">CHƯA PHÁT HIỆN</span><b>Không gặp mẫu lỗi có trong bộ quy tắc</b><p>Điều này không khẳng định toàn bộ bài đúng tuyệt đối; những cấu trúc phức tạp vẫn cần người học tự kiểm tra.</p></div>`;
    const spellingHtml=(spelling.items||[]).length?`<div class="spelling-grid">${spelling.items.map(x=>`<div class="spelling-card"><div><b>${e(x.original)}</b>${x.count>1?` <small>×${x.count}</small>`:''}</div>${x.suggestion?`<div class="spell-arrow">→ <strong>${e(x.suggestion)}</strong></div><p>${x.distance===1?'Khả năng cao là lỗi gõ/chính tả.':'Gợi ý gần nhất; chỉ sửa nếu đúng với ý định.'}</p>`:'<p>Không có gợi ý đủ gần; có thể là tên riêng, từ chuyên ngành hoặc chuỗi bị nhận dạng sai.</p>'}</div>`).join('')}</div>`:'<div class="feedback-item"><span class="tag good">CHÍNH TẢ ỔN</span><span>Từ điển cục bộ không phát hiện từ đáng ngờ rõ ràng.</span></div>';
    const sentenceHtml=sentenceIssues.length?sentenceIssues.map(x=>`<div class="feedback-item"><span class="tag warn">${e(x.type)}</span><div class="quote-line">${e(x.original)}</div><p>${e(x.advice)}</p></div>`).join(''):'<div class="feedback-item"><span class="tag good">CÂU KHÁ RÕ</span><span>Không phát hiện câu vụn, thiếu động từ, quá dài hoặc lặp nguyên câu.</span></div>';
    const repeatedHtml=(vocab.repeated||[]).length?`<h4>Từ bị lặp nhiều</h4><div class="vocab-grid">${vocab.repeated.map(x=>`<div class="upgrade-card"><b>${e(x.word)} <span>${x.count} lần</span></b><p>${e(x.advice)}</p></div>`).join('')}</div>`:'<p class="muted">Không có từ nội dung ngoài chủ đề bị lặp quá nhiều.</p>';
    const upgradeHtml=(vocab.upgrades||[]).length?`<h4>Gợi ý nâng cấp từ vựng</h4><div class="vocab-grid">${vocab.upgrades.map(x=>`<div class="upgrade-card"><b>${e(x.from)} → ${e(x.to)}</b><p>${e(x.note)}</p></div>`).join('')}</div>`:'';
    const phraseHtml=(vocab.phraseWarnings||[]).length?`<h4>Cụm bị dùng lặp</h4>${vocab.phraseWarnings.map(x=>`<div class="feedback-item"><b>${e(x.phrase)} · ${x.count} lần</b><p>${e(x.advice)}</p></div>`).join('')}`:'';
    const pronunciationHtml=pronunciationTips.length?pronunciationTips.map(t=>`<div class="pronunciation-block"><b>${e(t.title)}</b><p>${e(t.advice)}</p><div class="part-tags">${(t.words||[]).map(w=>`<button class="chip" data-speak-word="${e(w)}">🔊 ${e(w)}</button>`).join('')}</div></div>`).join(''):'<p class="muted">Chưa tạo được nhóm từ phát âm cần tự kiểm tra.</p>';
    const matched=(integrity.relevance?.matched||[]);const relevanceHtml=`<div class="relevance-meter"><div><b>${integrity.relevance?.score??stats.relevance??0}/100</b><span>Mức liên quan ước lượng</span></div><div class="metric-track"><i style="width:${clamp(integrity.relevance?.score??stats.relevance??0)}%"></i></div></div>${matched.length?`<p><b>Tín hiệu cùng chủ đề:</b> ${matched.map(e).join(', ')}</p>`:'<p class="muted">Chưa tìm thấy từ hoặc ý đủ rõ để kết nối với chủ đề.</p>'}`;
    const capNote=Number(integrity.scoreCap)<10?`<div class="score-cap-note">Điểm phần này bị giới hạn tối đa ${Number(integrity.scoreCap).toFixed(1)}/10 do chất lượng đầu vào.</div>`:'';
    return `<article class="feedback-section card">${aiReviewHtml(p)}<div class="part-report-head offline-report-head"><div><span class="eyebrow">PART ${p.partIndex+1} · ${p.duration?formatTime(p.duration):''}</span><h2>Điểm ước lượng ${Number(a.score||0).toFixed(1)}/10</h2>${capNote}</div><span class="confidence-pill ${statusClass}">${e(integrity.label||'Chấm cục bộ')}</span></div><div class="part-tags"><span>${stats.wc||0} từ</span><span>${stats.wpm||0} từ/phút</span><span>Chất lượng đầu vào ${stats.inputQuality??integrity.quality??'-'}%</span><span>Liên quan đề ${stats.relevance??integrity.relevance?.score??'-'}%</span><span>Nhận diện từ ${stats.knownEnglish??Math.round((spelling.knownRatio||0)*100)}%</span><span>Hoàn thành yêu cầu ${stats.taskCompletion??stats.coverage??0}%</span></div>
    <div class="section-divider"><h3>1. Bộ lọc nhập linh tinh và tính hợp lệ</h3><div class="quality-banner ${statusClass}"><b>${e(integrity.label)}</b><span>Điểm chất lượng đầu vào: ${integrity.quality??'-'}/100</span></div><div class="quality-check-grid">${integrityChecks}</div>${integrityIssues||'<p class="muted">Không phát hiện dấu hiệu gõ ngẫu nhiên, chép đề hoặc đoạn không phải câu tiếng Anh.</p>'}</div>
    <div class="section-divider"><h3>2. Mức độ liên quan đến đề</h3>${relevanceHtml}</div>
    <div class="section-divider"><h3>3. Bảng kiểm yêu cầu đề</h3><p class="muted">Dấu ✓ chỉ có nghĩa web tìm thấy tín hiệu tương ứng; Ngọc vẫn cần đọc lại để bảo đảm ý đúng và đủ.</p>${checklistHtml}</div>
    <div class="section-divider"><h3>4. Điểm làm tốt</h3>${positives.map(x=>`<div class="feedback-item"><span class="tag good">ĐIỂM TỐT</span><span>${e(x)}</span></div>`).join('')||'<p class="muted">Chưa đủ dữ liệu hợp lệ để xác định điểm mạnh.</p>'}</div>
    <div class="section-divider"><h3>5. Cần sửa và cách luyện</h3>${improvements.map((x,i)=>`<div class="feedback-item priority-${x.priority??3}"><span class="tag ${x.priority===0?'bad':'warn'}">ƯU TIÊN ${i+1}</span><b>${e(x.title)}</b><p>${e(x.detail)}</p><div class="correction"><b>Cách luyện:</b> ${e(x.action)}</div></div>`).join('')||'<p class="muted">Không có mục ưu tiên lớn trong bộ phân tích hiện tại.</p>'}</div>
    <div class="section-divider"><h3>6. Ngữ pháp và collocation</h3>${grammarHtml}</div>
    <div class="section-divider"><h3>7. Chính tả và từ không nhận diện</h3><p class="muted">Tên riêng và từ chuyên ngành có thể bị cảnh báo nhầm; chỉ sửa khi gợi ý đúng với ý định.</p>${spellingHtml}</div>
    <div class="section-divider"><h3>8. Cấu trúc câu và ngắt ý</h3>${sentenceHtml}</div>
    <div class="section-divider"><h3>9. Từ vựng và độ lặp</h3>${repeatedHtml}${upgradeHtml}${phraseHtml}</div>
    <div class="section-divider"><h3>10. Bản chép lời của Ngọc</h3><div class="transcript-read">${e(p.transcript)}</div>${p.audioUrl?`<audio controls src="${p.audioUrl}" style="width:100%;margin-top:10px"></audio>`:''}</div>
    <div class="section-divider"><h3>11. Bản sửa tự động thận trọng</h3><p class="muted">Web chỉ thay lỗi chính tả khoảng cách 1 và mẫu ngữ pháp tương đối chắc chắn; không tự bịa thêm nội dung.</p><div class="transcript-read corrected-read">${e(a.corrected||p.transcript)}</div><button class="btn ghost" data-copy-corrected="${p.partIndex}" style="margin-top:10px">Sao chép bản chỉnh</button></div>
    <div class="section-divider"><h3>12. Từ cần tự kiểm tra phát âm</h3><p class="muted">Đây là danh sách từ dễ nhầm, không phải kết luận Ngọc chắc chắn phát âm sai.</p>${pronunciationHtml}</div>
    <div class="section-divider"><h3>13. Dàn ý luyện lại</h3><div class="retry-plan">${retryPlan.map(x=>`<div>${e(x)}</div>`).join('')||'<div>Đọc lại bảng kiểm, sửa các lỗi ưu tiên và nói lại một lần.</div>'}</div><button class="btn ghost" data-copy-plan="${p.partIndex}" style="margin-top:10px">Sao chép dàn ý</button></div>${sample?`<details class="sample-details"><summary class="btn secondary">Xem bài mẫu trong tài liệu</summary><h3>Bài mẫu tiếng Anh</h3><div class="transcript-read sample-answer">${e(sample)}</div>${sampleVi?`<h3>Bản dịch tiếng Việt</h3><div class="transcript-read sample-answer">${e(sampleVi)}</div>`:''}</details>`:''}</article>`;
  }
  function topActions(r){const all=r.parts.flatMap(p=>p.analysis?.improvements||[]).sort((a,b)=>(a.priority||9)-(b.priority||9));const seen=new Set(),out=[];for(const x of all){if(!seen.has(x.title)){seen.add(x.title);out.push(x);}if(out.length===5)break;}return out;}
  function reportText(r){
    const lines=[`BÁO CÁO SPEAKING VSTEP AI + OFFLINE - ${r.title}`,`Ngày: ${new Date(r.date).toLocaleString('vi-VN')}`,`Điểm AI: ${r.aiScore??'chưa có'}/10${r.aiLevel?` - ${r.aiLevel}`:''}`,`Điểm offline: ${r.score}/10 - ${r.level}`,`Offline: Nội dung ${r.metrics.content}/100 | Trôi chảy ${r.metrics.fluency}/100 | Ngữ pháp ${r.metrics.grammar}/100 | Từ vựng ${r.metrics.vocabulary}/100 | Bố cục ${r.metrics.organization??'-'}/100 | Phát âm ${r.metrics.pronunciation}/100`,'',`LƯU Ý: AI chấm bản chép lời và dữ liệu thời lượng; phần phát âm không phải kết luận chính thức. Bộ chấm offline vẫn hoạt động khi AI không kết nối được.`,''];
    for(const p of r.parts){
      const a=p.analysis||{},i=a.integrity||{},sp=a.spelling||{};
      lines.push(`PART ${p.partIndex+1}`,`Điểm offline: ${a.score??'-'}/10`,`Chất lượng đầu vào: ${i.quality??'-'}/100 - ${i.label||'Báo cáo cũ'}`,`Mức liên quan đề: ${i.relevance?.score??a.stats?.relevance??'-'}/100`,`Tỷ lệ từ được nhận diện: ${Math.round((sp.knownRatio??1)*100)}%`,`Bản chép lời: ${p.transcript}`,`Bản chỉnh cơ bản: ${a.corrected||p.transcript}`,'');
      if(p.aiReview){const ai=p.aiReview;lines.push('NHẬN XÉT AI:',`Điểm AI: ${ai.scores?.total??'-'}/10`,`Tính hợp lệ: ${ai.validity?.label||'-'} - ${ai.validity?.explanation||''}`,'Điểm mạnh:',...(ai.strengths||[]).map(x=>`- ${x}`),'Cần cải thiện:',...(ai.improvements||[]).map(x=>`- ${x}`),'Lỗi cụ thể:',...(ai.errors||[]).map(x=>`- [${x.category}] ${x.original} -> ${x.suggestion}: ${x.vi||x.en||''}`),`Bản AI sửa: ${ai.correctedEnglish||''}`,`Bản nói B1-B2: ${ai.naturalB1B2||''}`,`Bản dịch: ${ai.translationVi||''}`,'');}else if(p.aiError){lines.push('NHẬN XÉT AI:',`- Chưa chấm được: ${p.aiError}`,'');}
      lines.push('KIỂM TRA TÍNH HỢP LỆ:');(i.issues||[]).forEach(x=>lines.push(`- ${x.title}: ${x.detail} Cách xử lý: ${x.action}`));if(!(i.issues||[]).length)lines.push('- Không phát hiện dấu hiệu nhập linh tinh rõ ràng.');
      lines.push('','BẢNG KIỂM ĐỀ:');(a.taskChecks||[]).forEach(x=>lines.push(`${x.hit?'[x]':'[ ]'} ${x.label}${x.hit?'':` — ${x.advice||''}`}`));
      lines.push('','LỖI NGỮ PHÁP/COLLOCATION:');(a.grammar||[]).forEach(x=>lines.push(`- ${x.original||x.from} -> ${x.corrected||x.to}: ${x.explain}`));if(!(a.grammar||[]).length)lines.push('- Chưa phát hiện mẫu lỗi có trong bộ quy tắc.');
      lines.push('','CHÍNH TẢ:');(sp.items||[]).forEach(x=>lines.push(`- ${x.original}${x.suggestion?` -> ${x.suggestion}`:''}${x.count>1?` (${x.count} lần)`:''}`));if(!(sp.items||[]).length)lines.push('- Không có từ đáng ngờ rõ ràng.');
      lines.push('','CẦN CẢI THIỆN:');(a.improvements||[]).forEach(x=>lines.push(`- ${x.title}: ${x.detail} Cách luyện: ${x.action}`));
      lines.push('','DÀN Ý LUYỆN LẠI:',...(a.retryPlan||[]),'','--------------------','');
    }
    return lines.join('\n');
  }
  function saveHistory(report){const list=getHistory();const compact=JSON.parse(JSON.stringify(report,(k,v)=>k==='audioUrl'?null:v));list.unshift(compact);localStorage.setItem('ngoc-vstep-history',JSON.stringify(list.slice(0,30)));}
  function getHistory(){try{return JSON.parse(localStorage.getItem('ngoc-vstep-history')||'[]');}catch(_){return [];}}
  function renderHistory(){const list=getHistory();app.innerHTML=`<section class="shell page-head"><span class="eyebrow">TIẾN BỘ CỦA NGỌC</span><h1>Lịch sử bài làm</h1><p class="muted">Lưu trên trình duyệt này. Bản ghi âm chỉ tồn tại trong phiên hiện tại; điểm, bản chép lời và góp ý được lưu.</p><div class="toolbar"><button class="btn secondary" id="exportHistory" ${list.length?'':'disabled'}>Xuất dữ liệu JSON</button><button class="btn danger" id="clearHistory" ${list.length?'':'disabled'}>Xóa toàn bộ</button></div></section><section class="shell history-list">${list.length?list.map((r,i)=>`<article class="history-item card"><div class="history-score">${Number(r.aiScore??r.score).toFixed(1)}</div><div><h3>${e(r.title)}</h3><p>${new Date(r.date).toLocaleString('vi-VN')} · ${e(r.aiLevel||r.level)}${r.aiScore!=null?' · AI':''}</p></div><div class="history-actions"><button class="btn primary" data-view-report="${i}">Xem góp ý</button><button class="btn ghost" data-retry-history="${r.testId}">Làm lại</button><button class="btn danger" data-delete-history="${i}">Xóa</button></div></article>`).join(''):`<article class="empty card">Chưa có bài làm nào. Hãy chọn một đề và bắt đầu luyện.</article>`}</section>`;
    document.querySelectorAll('[data-view-report]').forEach(b=>b.onclick=()=>{state.report=getHistory()[+b.dataset.viewReport];state.view='report';render();});document.querySelectorAll('[data-retry-history]').forEach(b=>b.onclick=()=>openSetup(b.dataset.retryHistory));document.querySelectorAll('[data-delete-history]').forEach(b=>b.onclick=()=>{const h=getHistory();h.splice(+b.dataset.deleteHistory,1);localStorage.setItem('ngoc-vstep-history',JSON.stringify(h));renderHistory();});document.getElementById('exportHistory').onclick=()=>download('Lich_su_VSTEP_Speaking_Ngoc.json',JSON.stringify(list,null,2),'application/json');document.getElementById('clearHistory').onclick=()=>{if(confirm('Xóa toàn bộ lịch sử bài làm?')){localStorage.removeItem('ngoc-vstep-history');renderHistory();}};
  }

  function speak(text){if(!('speechSynthesis'in window)){toast('Trình duyệt không hỗ trợ đọc văn bản.');return;}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.86;const voices=speechSynthesis.getVoices();u.voice=voices.find(v=>v.lang.startsWith('en-US'))||voices.find(v=>v.lang.startsWith('en'))||null;speechSynthesis.speak(u);}

  window.__VSTEP_ENGINE__={assessInputIntegrity,analyzePart,applyGrammarRules,sentenceDiagnostics,spellReview,relevanceReview,partReportHtml,reportText,tests:TESTS};

  if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
  render();
})();
