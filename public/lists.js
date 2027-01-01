// Lists the server and the app both use: universities, MBTI types, and everything a chithi can be written with.
(function (root, make) { const v = make(); if (typeof module === 'object' && module.exports) module.exports = v; else root.LISTS = v; })(typeof self !== 'undefined' ? self : this, () => ({
  CAMPUSES: ['BUET', 'BracU', 'NSU', 'AIUB', 'IUB', 'DU', 'CU', 'RU', 'IU', 'IUT', 'MIST', 'DMC', 'RMC', 'CMC', 'MMC', 'SUST'],
  MBTI: ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'],
  // letter designs (the pictures are in papers.js); the first four are the plain papers from earlier versions
  PAPERS: ['ochena', 'cream', 'rose', 'leaf', 'night', 'moon', 'krishnochura', 'rain', 'nakshi', 'river', 'shapla', 'kash', 'rickshaw', 'window', 'post',
    'jonaki', 'sarso', 'sea', 'tea', 'kuasha', 'alpona', 'kodom', 'train', 'kraft'],
  PENS: ['ink', 'hand', 'brush', 'type'],
  STAMPS: ['heart', 'doyel', 'cha', 'moon', 'boat', 'flower'],
  FEELS: ['love', 'crush', 'miss', 'sorry', 'thanks', 'secret'],
}));
