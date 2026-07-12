/*
  NGỌC VSTEP SPEAKING — NỘI DUNG MỚI 12/07/2026
  Cách gắn vào web Vercel:
  1) Đưa file này vào cùng thư mục với index.html, data.js và app.js.
  2) Trong index.html, đặt dòng sau NGAY SAU data.js và TRƯỚC app.js:
     <script src="new-speaking-content-2026-07-12.js"></script>
  File này chỉ bổ sung dữ liệu, không sửa API, package.json hay vercel.json.
*/
(function () {
  "use strict";

  var UPDATE_TAG = "ngoc-speaking-new-2026-07-12";
  var tests = window.VSTEP_TESTS;
  if (!Array.isArray(tests)) {
    console.error("[Speaking update] Không tìm thấy window.VSTEP_TESTS. Hãy đặt file sau data.js và trước app.js.");
    return;
  }

  if (!tests.some(function (item) { return item && item.updateTag === UPDATE_TAG; })) {
    var ids = tests.map(function (item) { return Number(item && item.id); }).filter(Number.isFinite);
    var nextId = ids.length ? Math.max.apply(null, ids) + 1 : tests.length;
    var newTest = {
  "updateTag": "ngoc-speaking-new-2026-07-12",
  "newContent": true,
  "review": true,
  "reviewNew": true,
  "recentReview": true,
  "sourceType": "review",
  "title": "🆕 REVIEW 12/07 — Green spaces / Food",
  "title_vi": "🆕 NỘI DUNG MỚI — Không gian xanh / Đồ ăn",
  "source": "🆕 Nội dung mới 12/07/2026 — tái dựng từ review thí sinh; câu chữ được chuẩn hóa để luyện VSTEP",
  "part1": {
    "topics": [
      {
        "en": "Green spaces",
        "vi": "Không gian xanh",
        "questions": [
          {
            "en": "Are there many green spaces where you live?",
            "vi": "Nơi bạn sống có nhiều không gian xanh không?"
          },
          {
            "en": "How often do you visit parks or gardens?",
            "vi": "Bạn thường đến công viên hoặc vườn cây bao lâu một lần?"
          },
          {
            "en": "Why are green spaces important in cities?",
            "vi": "Tại sao không gian xanh lại quan trọng trong thành phố?"
          }
        ]
      },
      {
        "en": "Food",
        "vi": "Đồ ăn",
        "questions": [
          {
            "en": "What kind of food do you usually eat?",
            "vi": "Bạn thường ăn loại đồ ăn nào?"
          },
          {
            "en": "Do you prefer home-cooked food or eating out? Why?",
            "vi": "Bạn thích đồ ăn nấu tại nhà hay ăn ngoài hơn? Tại sao?"
          },
          {
            "en": "Do you think young people pay enough attention to healthy food?",
            "vi": "Bạn có nghĩ người trẻ quan tâm đầy đủ đến đồ ăn lành mạnh không?"
          }
        ]
      }
    ],
    "sample_en": "I am going to talk about green spaces and food. There are several parks and tree-lined streets near my home, although I think the area still needs more public gardens. I normally visit a park once or twice a week to walk, exercise, and get some fresh air. Green spaces are important because they reduce pollution, make cities cooler, and give people a quiet place to relax. Moving on to food, I usually eat simple Vietnamese meals with rice, vegetables, eggs, fish, or meat. I prefer home-cooked food because it is cleaner, healthier, and usually cheaper than eating at restaurants. However, I sometimes eat out with friends at the weekend. In my opinion, many young people understand the value of healthy food, but fast food and sugary drinks are still popular because they are convenient and tasty.",
    "sample_vi": "Tôi sẽ nói về không gian xanh và đồ ăn. Gần nhà tôi có một số công viên và đường có nhiều cây, mặc dù tôi nghĩ khu vực này vẫn cần thêm vườn công cộng. Tôi thường đến công viên một hoặc hai lần mỗi tuần để đi bộ, tập thể dục và hít thở không khí trong lành. Không gian xanh quan trọng vì giúp giảm ô nhiễm, làm thành phố mát hơn và tạo nơi yên tĩnh để thư giãn. Chuyển sang đồ ăn, tôi thường ăn các bữa cơm Việt Nam đơn giản với cơm, rau, trứng, cá hoặc thịt. Tôi thích đồ ăn nấu tại nhà vì sạch hơn, lành mạnh hơn và thường rẻ hơn ăn ở nhà hàng. Tuy nhiên, thỉnh thoảng tôi vẫn đi ăn với bạn vào cuối tuần. Theo tôi, nhiều bạn trẻ hiểu giá trị của đồ ăn lành mạnh, nhưng đồ ăn nhanh và nước ngọt vẫn phổ biến vì tiện lợi và ngon."
  },
  "part2": {
    "prompt_en": "You see your close friend cheating in an examination. Three possible actions are suggested: ignore the situation, report it to the teacher, or talk to your friend directly. Which option do you think is the best choice? Give reasons for your choice and explain why the other options are less suitable.",
    "prompt_vi": "Bạn nhìn thấy một người bạn thân gian lận trong kỳ thi. Ba cách xử lý được đưa ra: phớt lờ, báo với giáo viên hoặc nói chuyện trực tiếp với người bạn đó. Bạn cho rằng phương án nào phù hợp nhất? Hãy nêu lý do và giải thích vì sao hai phương án còn lại kém phù hợp hơn.",
    "situation_en": "You see your close friend cheating in an examination. You can ignore it, report it to the teacher, or talk to your friend directly.",
    "sample_en": "Among the three options, I would talk to my friend directly. First, this gives my friend a chance to understand that cheating is dishonest and can cause serious consequences. I can speak privately and calmly, so my friend will not feel humiliated in front of other students. Second, I can encourage him or her to admit the mistake and study more carefully for the next examination. Ignoring the situation is not suitable because it indirectly accepts dishonest behaviour and the cheating may happen again. Reporting the matter immediately may protect fairness, but it could seriously damage our friendship and may be too harsh if this is the first offence. However, if my friend refuses to stop or continues cheating, I would then inform the teacher. In short, a direct conversation is the best first step because it is honest, educational, and respectful.",
    "sample_vi": "Trong ba phương án, tôi sẽ nói chuyện trực tiếp với bạn mình. Trước hết, cách này cho bạn cơ hội hiểu rằng gian lận là không trung thực và có thể gây hậu quả nghiêm trọng. Tôi có thể nói riêng và bình tĩnh để bạn không cảm thấy xấu hổ trước những học sinh khác. Thứ hai, tôi có thể khuyến khích bạn thừa nhận sai lầm và học nghiêm túc hơn cho kỳ thi sau. Phớt lờ không phù hợp vì gián tiếp chấp nhận hành vi thiếu trung thực và việc gian lận có thể lặp lại. Báo ngay với giáo viên có thể bảo vệ sự công bằng, nhưng có thể làm tổn hại nghiêm trọng tình bạn và hơi quá nặng nếu đây là lần đầu. Tuy nhiên, nếu bạn không chịu dừng lại hoặc tiếp tục gian lận, khi đó tôi sẽ báo giáo viên. Tóm lại, nói chuyện trực tiếp là bước đầu tốt nhất vì trung thực, có tính giáo dục và tôn trọng."
  },
  "part3": {
    "topic_en": "Cashless payment brings several benefits.",
    "topic_vi": "Thanh toán không dùng tiền mặt mang lại nhiều lợi ích.",
    "ideas": [
      {
        "en": "Convenient",
        "vi": "Tiện lợi"
      },
      {
        "en": "Safe",
        "vi": "An toàn"
      },
      {
        "en": "Fast",
        "vi": "Nhanh chóng"
      },
      {
        "en": "Your own idea: easier to track spending",
        "vi": "Ý riêng: dễ theo dõi chi tiêu"
      }
    ],
    "sample_en": "Cashless payment has become common in daily life and it offers several clear benefits. First, it is convenient because people can pay with a phone or a bank card without carrying much cash. This is especially useful when shopping online or paying bills. Second, it can be safer because users do not need to keep a large amount of money in their wallets. Many applications also require a password, fingerprint, or confirmation code. Third, cashless transactions are fast. A payment can be completed in a few seconds, which reduces waiting time at shops and restaurants. Another advantage is that digital records help people check how much they have spent and manage their budgets more carefully. However, users should protect their personal information and avoid suspicious links. In conclusion, cashless payment is convenient, safe, fast, and helpful for money management when it is used responsibly.",
    "sample_vi": "Thanh toán không dùng tiền mặt đã trở nên phổ biến trong cuộc sống hằng ngày và mang lại nhiều lợi ích rõ ràng. Thứ nhất, nó tiện lợi vì mọi người có thể thanh toán bằng điện thoại hoặc thẻ ngân hàng mà không cần mang nhiều tiền mặt. Điều này đặc biệt hữu ích khi mua sắm trực tuyến hoặc trả hóa đơn. Thứ hai, nó có thể an toàn hơn vì người dùng không phải giữ nhiều tiền trong ví. Nhiều ứng dụng còn yêu cầu mật khẩu, vân tay hoặc mã xác nhận. Thứ ba, giao dịch không tiền mặt rất nhanh. Một khoản thanh toán có thể hoàn tất trong vài giây, giúp giảm thời gian chờ tại cửa hàng và nhà hàng. Một lợi ích khác là lịch sử giao dịch giúp mọi người kiểm tra số tiền đã chi và quản lý ngân sách cẩn thận hơn. Tuy nhiên, người dùng phải bảo vệ thông tin cá nhân và tránh các đường link đáng ngờ. Tóm lại, thanh toán không tiền mặt tiện lợi, an toàn, nhanh chóng và hữu ích cho việc quản lý tiền nếu được sử dụng có trách nhiệm.",
    "followups": []
  }
};
    newTest.id = nextId;
    tests.push(newTest);
  }

  var bank = window.EXTRA_TOPIC_BANK;
  if (!bank || typeof bank !== "object") {
    bank = { part1: [], part2: [], part3: [] };
    window.EXTRA_TOPIC_BANK = bank;
  }
  ["part1", "part2", "part3"].forEach(function (part) {
    if (!Array.isArray(bank[part])) bank[part] = [];
  });

  function appendUnique(target, additions) {
    additions.forEach(function (item) {
      var key = String(item.name || item.topic || item.prompt || "").replace(/^🆕\s*/, "").toLowerCase();
      var exists = target.some(function (oldItem) {
        var oldKey = String(oldItem.name || oldItem.topic || oldItem.prompt || "").replace(/^🆕\s*/, "").toLowerCase();
        return oldKey === key;
      });
      if (!exists) target.push(item);
    });
  }

  appendUnique(bank.part1, [
  {
    "name": "🆕 Green spaces",
    "vi": "🆕 Không gian xanh",
    "questions": [
      "Are there many green spaces where you live?",
      "How often do you visit parks or gardens?",
      "What activities do people do in green spaces?",
      "Why are green spaces important in big cities?"
    ]
  },
  {
    "name": "🆕 Food and healthy eating",
    "vi": "🆕 Đồ ăn và ăn uống lành mạnh",
    "questions": [
      "What kind of food do you usually eat?",
      "Do you prefer home-cooked food or eating out?",
      "What is a popular dish in your hometown?",
      "Do young people pay enough attention to healthy food?"
    ]
  }
]);
  appendUnique(bank.part2, [
  {
    "name": "🆕 Dealing with a friend who cheats",
    "vi": "🆕 Xử lý khi bạn gian lận",
    "prompt": "You see your close friend cheating in an examination. The options are ignoring it, reporting it to the teacher, or talking to your friend directly. Which option is the best?"
  }
]);
  appendUnique(bank.part3, [
  {
    "name": "🆕 Benefits of traditional festivals",
    "vi": "🆕 Lợi ích của lễ hội truyền thống",
    "topic": "Traditional festivals bring several benefits.",
    "ideas": [
      "Preserve traditional culture",
      "Bring people together",
      "Attract tourists",
      "Create unforgettable memories"
    ]
  },
  {
    "name": "🆕 Disadvantages of using AI tools for learning",
    "vi": "🆕 Hạn chế của việc dùng công cụ AI trong học tập",
    "topic": "Using AI tools for learning may have several disadvantages.",
    "ideas": [
      "Reduced thinking skills",
      "Dependence on technology",
      "Lack of creativity",
      "Risk of cheating"
    ]
  },
  {
    "name": "🆕 Benefits of organizing workshops",
    "vi": "🆕 Lợi ích của việc tổ chức hội thảo",
    "topic": "Organizing workshops offers several benefits.",
    "ideas": [
      "Expand social networks",
      "Improve knowledge and skills",
      "Share ideas and experiences",
      "Boost confidence"
    ]
  },
  {
    "name": "🆕 Benefits of travelling to disadvantaged areas",
    "vi": "🆕 Lợi ích của du lịch tới khu vực khó khăn",
    "topic": "Travelling to disadvantaged areas can bring several benefits.",
    "ideas": [
      "Support the local economy",
      "Learn about local culture",
      "Create job opportunities",
      "Improve local infrastructure"
    ]
  },
  {
    "name": "🆕 Reducing childhood obesity",
    "vi": "🆕 Giảm béo phì ở trẻ em",
    "topic": "There are several ways to reduce childhood obesity.",
    "ideas": [
      "Encourage regular exercise",
      "Promote healthy eating",
      "Reduce screen time",
      "Teach parents and children about nutrition"
    ]
  },
  {
    "name": "🆕 Benefits of extracurricular activities",
    "vi": "🆕 Lợi ích của hoạt động ngoại khóa",
    "topic": "Participating in extracurricular activities brings many benefits.",
    "ideas": [
      "Improve social connections",
      "Support physical and mental health",
      "Develop important life skills",
      "Discover personal strengths"
    ]
  },
  {
    "name": "🆕 Disadvantages of self-employment",
    "vi": "🆕 Hạn chế của việc tự làm chủ",
    "topic": "Self-employment may have several disadvantages.",
    "ideas": [
      "Unstable income",
      "Long working hours",
      "High responsibility",
      "Limited employee benefits"
    ]
  },
  {
    "name": "🆕 Benefits of museums and art exhibitions",
    "vi": "🆕 Lợi ích của bảo tàng và triển lãm nghệ thuật",
    "topic": "Museums and art exhibitions offer several benefits.",
    "ideas": [
      "Preserve history and culture",
      "Improve knowledge",
      "Promote economic development",
      "Inspire creativity"
    ]
  },
  {
    "name": "🆕 Benefits of having a holiday at home",
    "vi": "🆕 Lợi ích của kỳ nghỉ tại nhà",
    "topic": "Having a holiday at home can bring several benefits.",
    "ideas": [
      "Save money",
      "Relax without travelling",
      "Spend more time with family",
      "Avoid travel stress"
    ]
  },
  {
    "name": "🆕 Disadvantages of doing exercise",
    "vi": "🆕 Một số bất lợi của việc tập thể dục",
    "topic": "Doing exercise may also have some disadvantages.",
    "ideas": [
      "Time-consuming",
      "Can be expensive",
      "Risk of injury",
      "May be difficult to maintain regularly"
    ]
  }
]);

  window.NGOC_SPEAKING_UPDATE_20260712 = {
    loaded: true,
    label: "🆕 NỘI DUNG MỚI 12/07/2026",
    fullTestsAdded: 1,
    part1TopicsAdded: 2,
    part2TopicsAdded: 1,
    part3TopicsAdded: 10
  };
})();
