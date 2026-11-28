const START_SECONDS = 10 * 60;
let secondsLeft = START_SECONDS;
let timerInterval = null;

const timerEl = document.getElementById('timer');
const titleEl = document.getElementById('scene-title');
const chapterEl = document.getElementById('chapter');
const storyEl = document.getElementById('story');
const extraEl = document.getElementById('extra-story');
const messageEl = document.getElementById('message');
const choicesEl = document.getElementById('choices');
const overlay = document.getElementById('overlay');

const scenes = {
  stranger: {
    chapter: 'ГЛАВА 02 / НЕЗНАКОМЕЦ',
    title: 'СЛЕДУЙ ЗА СВЕТОМ',
    story: 'Ты решаешь довериться незнакомцу. Он быстро идёт по узкому переулку, время от времени оглядываясь. «Меня зовут Марк. Не задавай вопросов, просто держись рядом», — шепчет он.',
    extra: 'Через пару минут вы доходите до развилки. Слева виднеется старая станция метро. Справа — здание полицейского участка. Марк настаивает идти в метро, но ты замечаешь, что его фонарик мигает три раза, будто подаёт сигнал.',
    options: [
      ['01','Пойти в метро','Возможно, там есть подземный выход.','metro'],
      ['02','Потребовать объяснений','Ты хочешь знать, кто такой Марк.','demand'],
      ['03','Незаметно свернуть к участку','Лучше проверить всё самому.','station']
    ]
  },
  run: {
    chapter: 'ГЛАВА 02 / ПОГОНЯ',
    title: 'БЕГИ, НЕ ОГЛЯДЫВАЙСЯ',
    story: 'Ты срываешься с места и бежишь по пустой улице. За спиной слышны быстрые шаги. Незнакомец кричит: «Стой! Там опасно!» Но ты не останавливаешься.',
    extra: 'Впереди два пути: ярко освещённый магазин с разбитой витриной и узкий тоннель под дорогой. Телефон показывает, что сигнал появился на секунду, а затем снова исчез.',
    options: [
      ['01','Забежать в магазин','Попробовать найти укрытие и припасы.','shop'],
      ['02','Спрятаться в тоннеле','Темнота поможет скрыться.','tunnel'],
      ['03','Продолжить бежать прямо','Не останавливаться ни на секунду.','street']
    ]
  },
  hide: {
    chapter: 'ГЛАВА 02 / УКРЫТИЕ',
    title: 'ДОМ С ПУСТЫМИ ОКНАМИ',
    story: 'Ты бросаешься в ближайший дом и закрываешь за собой дверь. Внутри пахнет сыростью. На стене кто-то написал: «ОН ВИДИТ ТЕБЯ». Снаружи слышны медленные шаги.',
    extra: 'В коридоре ты замечаешь лестницу в подвал и дверь комнаты, из-под которой пробивается слабый свет. На полу лежит связка ключей.',
    options: [
      ['01','Спуститься в подвал','Там можно переждать опасность.','basement'],
      ['02','Зайти в освещённую комнату','Возможно, внутри кто-то есть.','room'],
      ['03','Взять ключи и выйти через заднюю дверь','Нужно двигаться дальше.','backdoor']
    ]
  }
};

const endings = {
  metro: ['НЕ ТОТ ПОЕЗД','Марк исчезает в темноте тоннеля. Вдалеке загораются фары поезда, хотя эта линия закрыта много лет. Двери открываются. Внутри на всех сиденьях лежат телефоны с твоими фотографиями. Поезд уезжает без тебя.','☠'],
  demand: ['ПРАВДА','Марк медленно опускает фонарик. Его лицо кажется знакомым — это ты сам, только старше. «Я уже пытался выбраться», — говорит он. Свет гаснет, и город снова становится тихим.','◉'],
  station: ['ПОЧТИ СВОБОДА','В участке ты находишь карту города и ключ от служебной машины. По рации звучит голос диспетчера: «Выход открыт на северном мосту». Ты успеваешь добраться туда и видишь рассвет. Ты выбрался!','✓'],
  shop: ['ЛОВУШКА','За прилавком стоит манекен в твоей одежде. На кассе лежит записка: «Ты уже был здесь». Дверь магазина захлопывается, а за витриной появляется силуэт.','☠'],
  tunnel: ['ТИШИНА ПОД ЗЕМЛЁЙ','В тоннеле ты находишь аварийный люк. Он ведёт наружу, за городскую черту. Когда выбираешься, телефон показывает одно новое сообщение: «Ты сделал правильный выбор».','✓'],
  street: ['ПОСЛЕДНИЙ ПОВОРОТ','Улица приводит к тупику. Шаги становятся всё ближе. Ты оборачиваешься — фонарик незнакомца уже светит прямо в лицо.','☠'],
  basement: ['НИЖЕ НЕКУДА','В подвале стоит старый радиоприёмник. Из него звучит твой собственный голос: «Не спускайся сюда». Дверь наверху медленно закрывается.','☠'],
  room: ['ЗАПИСЬ','В комнате стоит включённый монитор. На записи видно, как ты только что вошёл в этот дом. Под видео надпись: «Попытка номер 47». За спиной щёлкает замок.','☠'],
  backdoor: ['СВОБОДА','Ключ подходит к задней двери. За ней — лесная дорога и шлагбаум с работающим фонарём. Ты бежишь к свету. Впервые за долгое время телефон ловит сеть. Ты выбрался!','✓']
};

function renderChoices(options) {
  choicesEl.innerHTML = '';
  options.forEach(([num, label, hint, target]) => {
    const button = document.createElement('button');
    button.className = 'choice';
    button.innerHTML = `<span class="choice-number">${num}</span><span><b>${label}</b><small>${hint}</small></span><span class="arrow">↗</span>`;
    button.addEventListener('click', () => choose(target));
    choicesEl.appendChild(button);
  });
}

function choose(target) {
  const scene = scenes[target];
  if (scene) {
    chapterEl.textContent = scene.chapter;
    titleEl.textContent = scene.title;
    storyEl.textContent = scene.story;
    extraEl.textContent = scene.extra;
    messageEl.classList.add('hidden');
    renderChoices(scene.options);
    window.scrollTo({top: 0, behavior: 'smooth'});
    return;
  }
  const ending = endings[target];
  if (ending) finish(ending[0], ending[1], ending[2]);
}

function finish(title, text, icon) {
  clearInterval(timerInterval);
  document.getElementById('end-title').textContent = title;
  document.getElementById('end-text').textContent = text;
  document.getElementById('end-icon').textContent = icon;
  overlay.classList.remove('hidden');
}

function updateTimer() {
  const min = Math.floor(secondsLeft / 60).toString().padStart(2, '0');
  const sec = (secondsLeft % 60).toString().padStart(2, '0');
  timerEl.textContent = `${min}:${sec}`;
  timerEl.classList.toggle('danger', secondsLeft <= 60);
  if (secondsLeft <= 0) {
    finish('ВРЕМЯ ВЫШЛО', 'Телефон гаснет. В пустом городе одновременно загораются тысячи окон. Из каждого доносится один и тот же шёпот: «Мы предупреждали тебя». Ты не успел найти выход.', '⌛');
    return;
  }
  secondsLeft--;
}

function startGame() {
  clearInterval(timerInterval);
  secondsLeft = START_SECONDS;
  timerEl.classList.remove('danger');
  chapterEl.textContent = 'ГЛАВА 01 / ПРОБУЖДЕНИЕ';
  titleEl.textContent = 'ГОРОД, КОТОРОГО НЕТ';
  storyEl.textContent = 'Ты просыпаешься посреди заброшенного города. Вокруг — ни души. Разбитые окна, пустые улицы и странная тишина. Телефон вибрирует. На экране появляется сообщение:';
  extraEl.textContent = 'Вдруг за спиной раздаётся голос: «Эй, подожди! Я знаю, как отсюда выбраться!» Ты оборачиваешься и видишь незнакомца с фонариком.';
  messageEl.classList.remove('hidden');
  messageEl.querySelector('p').textContent = '«У тебя есть 10 минут, чтобы найти выход. Не доверяй никому».';
  renderChoices([
    ['01','Пойти за незнакомцем','Он говорит, что знает выход.','stranger'],
    ['02','Убежать от него','Лучше не доверять незнакомцам.','run'],
    ['03','Спрятаться в ближайшем доме','Переждать и осмотреться.','hide']
  ]);
  overlay.classList.add('hidden');
  updateTimer();
  timerInterval = setInterval(updateTimer, 1000);
}

document.getElementById('restart').addEventListener('click', startGame);
document.getElementById('again').addEventListener('click', startGame);
startGame();
