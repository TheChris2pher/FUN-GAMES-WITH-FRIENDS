'use strict';
// Word lists. Add words freely: one comma between each, duplicates are ignored.
// To add a language, add a key here and it appears in the room settings.

const LISTS = {
  en: {
    label: 'English',
    words: `
apple, banana, cherry, grapes, lemon, orange, pineapple, strawberry, watermelon, peach, pear, coconut, avocado, tomato, carrot,
potato, onion, garlic, corn, broccoli, mushroom, pumpkin, cucumber, chili pepper, eggplant, lettuce, bread, toast, sandwich, burger,
hot dog, pizza, taco, burrito, spaghetti, noodles, sushi, dumpling, rice, soup, salad, cheese, butter, egg, bacon,
sausage, steak, pancake, waffle, donut, cookie, cake, cupcake, pie, ice cream, popsicle, chocolate, candy, lollipop, popcorn,
honey, jam, ketchup, coffee, tea, milk, juice, lemonade, milkshake, bubble tea, water bottle, teapot, kettle, frying pan, fork,
spoon, knife, chopsticks, plate, bowl, mug, straw, oven, toaster, fridge, blender, dishwasher, microwave, sink, bathtub,
dog, cat, mouse, rabbit, hamster, horse, cow, pig, sheep, goat, chicken, duck, goose, turkey, donkey,
lion, tiger, bear, panda, koala, kangaroo, monkey, gorilla, elephant, giraffe, zebra, hippo, rhino, camel, llama,
wolf, fox, deer, moose, squirrel, hedgehog, raccoon, skunk, beaver, otter, sloth, bat, owl, eagle, parrot,
penguin, flamingo, peacock, swan, ostrich, crow, pigeon, woodpecker, snake, lizard, crocodile, turtle, frog, chameleon, dinosaur,
fish, shark, whale, dolphin, octopus, squid, jellyfish, crab, lobster, shrimp, starfish, seahorse, seal, walrus, clownfish,
ant, bee, butterfly, caterpillar, spider, ladybug, dragonfly, mosquito, snail, worm, scorpion, grasshopper, firefly, beetle, spider web,
dragon, unicorn, mermaid, ghost, vampire, zombie, werewolf, witch, wizard, fairy, robot, alien, monster, skeleton, snowman,
sun, moon, star, planet, earth, rainbow, cloud, rain, snow, lightning, tornado, volcano, mountain, river, waterfall,
beach, island, desert, forest, cave, lake, ocean, iceberg, cliff, field, tree, palm tree, cactus, flower, rose,
sunflower, tulip, leaf, grass, bush, seed, root, acorn, campfire, fire, smoke, bubble, shadow, footprint,
house, castle, tent, igloo, lighthouse, windmill, skyscraper, bridge, tower, pyramid, barn, church, school, hospital, library,
museum, airport, train station, supermarket, restaurant, cinema, playground, swimming pool, farm, garden, fence, chimney, roof, window, door,
stairs, elevator, ladder, bed, pillow, blanket, sofa, chair, table, desk, lamp, candle, mirror, clock, carpet,
curtain, bookshelf, drawer, key, lock, door handle, doorbell, trash can, broom, bucket, mop, vacuum cleaner, washing machine, iron, clothes hanger,
car, bus, truck, taxi, ambulance, fire truck, police car, tractor, motorcycle, bicycle, scooter, skateboard, train, subway, tram,
airplane, helicopter, hot air balloon, parachute, rocket, satellite, spaceship, boat, ship, submarine, canoe, sailboat, anchor, traffic light, wheel,
hat, cap, crown, helmet, glasses, sunglasses, scarf, tie, bow tie, shirt, sweater, jacket, raincoat, dress, skirt,
pants, shorts, socks, shoes, boots, sandals, high heels, gloves, belt, button, zipper, pocket, ring, necklace, earrings,
backpack, handbag, wallet, umbrella, suitcase, watch, comb, toothbrush, toothpaste, soap, shampoo, towel, toilet paper, lipstick, perfume,
eye, ear, nose, mouth, tooth, tongue, lips, beard, mustache, eyebrow, hair, finger, thumb, hand, elbow,
knee, foot, toe, heart, brain, bone, skull, muscle, belly button, freckles, wrinkle, ponytail, bald, fist, shoulder,
doctor, nurse, dentist, teacher, farmer, chef, police officer, firefighter, astronaut, pilot, pirate, ninja, knight, king, queen,
clown, magician, dancer, singer, painter, photographer, detective, thief, baker, plumber, lifeguard, waiter, scientist, soldier, cowboy,
pencil, pen, crayon, eraser, ruler, scissors, glue, tape, paper clip, stapler, notebook, book, newspaper, envelope, stamp,
paintbrush, palette, calculator, globe, map, compass, flag, magnet, microscope, telescope, light bulb, battery, plug, flashlight, matches,
hammer, screwdriver, saw, wrench, nail, axe, shovel, rake, drill, rope, chain, magnifying glass, toolbox, wheelbarrow, watering can,
phone, laptop, keyboard, computer mouse, television, radio, camera, headphones, microphone, speaker, printer, remote control, game controller, joystick, drone,
guitar, piano, violin, drum, trumpet, flute, harp, saxophone, accordion, xylophone, bell, whistle, music note, tambourine, maracas,
football, basketball, baseball, tennis, golf, bowling, volleyball, hockey, boxing, archery, surfing, skiing, snowboard, ice skates, trampoline,
dice, chess, puzzle, playing card, balloon, kite, yo-yo, teddy bear, doll, toy car, swing, slide, seesaw, sandcastle, roller coaster,
gift, birthday, wedding, fireworks, party hat, mask, trophy, medal, treasure, treasure map, diamond, coin, money, piggy bank, credit card,
sleep, dream, cry, laugh, sneeze, yawn, run, jump, swim, climb, dance, sing, hug, kiss, wink,
fishing, camping, cooking, painting, reading, driving, shopping, juggling, whisper, scream, high five, handshake, sunburn, haircut, traffic jam,
sunrise, sunset, night, summer, winter, spring, autumn, wind, fog, puddle, heat, shade, gravity, echo, magic,
invisible, tiny, giant, broken, sticky, lucky, hungry, angry, sleepy, dizzy, lazy, strong, frozen, spicy, dirty,
chewing gum, cotton candy, fortune cookie, gingerbread, snow globe, crystal ball, magic wand, flying carpet, time machine, message in a bottle,
black hole, shooting star, solar system, milky way, north pole, quicksand, hourglass, sundial, scarecrow, birdhouse, beehive, bird nest, fishbowl, dog house, mousetrap`
  },
  ko: {
    label: '한국어',
    words: `
사과, 바나나, 포도, 딸기, 수박, 참외, 복숭아, 귤, 감, 배, 레몬, 파인애플, 토마토, 당근, 감자,
고구마, 양파, 마늘, 고추, 옥수수, 버섯, 호박, 오이, 배추, 콩나물, 김치, 김밥, 떡볶이, 순대, 라면,
비빔밥, 냉면, 불고기, 삼겹살, 치킨, 피자, 햄버거, 만두, 짜장면, 탕수육, 떡국, 붕어빵, 호떡, 빙수, 아이스크림,
케이크, 도넛, 쿠키, 초콜릿, 사탕, 솜사탕, 팝콘, 식빵, 샌드위치, 계란, 우유, 커피, 주스, 물병, 젓가락,
숟가락, 포크, 접시, 냄비, 주전자, 밥솥, 냉장고, 전자레인지, 세탁기, 청소기, 선풍기, 에어컨, 텔레비전, 컴퓨터, 노트북,
키보드, 마우스, 휴대폰, 이어폰, 카메라, 시계, 거울, 침대, 베개, 이불, 의자, 책상, 소파, 전등, 양초,
강아지, 고양이, 토끼, 호랑이, 사자, 곰, 판다, 코끼리, 기린, 얼룩말, 하마, 원숭이, 고릴라, 캥거루, 코알라,
돼지, 소, 말, 양, 염소, 닭, 병아리, 오리, 거위, 펭귄, 독수리, 부엉이, 까치, 비둘기, 앵무새,
공작, 뱀, 악어, 거북이, 개구리, 공룡, 여우, 늑대, 사슴, 다람쥐, 고슴도치, 너구리, 박쥐, 햄스터, 낙타,
상어, 고래, 돌고래, 문어, 오징어, 해파리, 게, 새우, 불가사리, 물고기, 개미, 꿀벌, 나비, 거미, 잠자리,
무당벌레, 달팽이, 모기, 매미, 지렁이, 거미줄, 용, 도깨비, 귀신, 구미호, 인어, 유니콘, 마녀, 외계인, 로봇,
눈사람, 해, 달, 별, 지구, 무지개, 구름, 비, 눈, 번개, 태풍, 화산, 산, 강, 폭포,
바다, 섬, 사막, 숲, 동굴, 나무, 야자수, 선인장, 장미, 해바라기, 벚꽃, 단풍잎, 민들레, 잔디, 모닥불,
집, 한옥, 아파트, 성, 텐트, 이글루, 등대, 풍차, 다리, 탑, 피라미드, 학교, 병원, 도서관, 편의점,
영화관, 놀이터, 수영장, 공항, 지하철, 버스, 택시, 자동차, 트럭, 구급차, 소방차, 경찰차, 오토바이, 자전거, 킥보드,
기차, 비행기, 헬리콥터, 열기구, 로켓, 우주선, 배, 잠수함, 돛단배, 신호등, 횡단보도, 모자, 왕관, 안경, 선글라스,
목도리, 넥타이, 셔츠, 스웨터, 치마, 바지, 한복, 양말, 신발, 장화, 장갑, 단추, 반지, 목걸이, 귀걸이,
가방, 지갑, 우산, 칫솔, 치약, 비누, 수건, 휴지, 빗, 눈, 코, 입, 귀, 손, 발,
수염, 눈썹, 머리카락, 근육, 심장, 뼈, 해골, 의사, 간호사, 선생님, 요리사, 경찰, 소방관, 우주비행사, 해적,
왕, 왕비, 기사, 마술사, 광대, 화가, 가수, 농부, 탐정, 도둑, 연필, 지우개, 가위, 풀, 자,
공책, 책, 신문, 편지, 지도, 나침반, 자석, 현미경, 망원경, 전구, 건전지, 망치, 톱, 드라이버, 도끼,
삽, 사다리, 밧줄, 열쇠, 자물쇠, 기타, 피아노, 바이올린, 장구, 북, 피리, 트럼펫, 종, 마이크, 스피커,
축구, 농구, 야구, 배구, 탁구, 골프, 볼링, 수영, 태권도, 씨름, 양궁, 스키, 썰매, 윷놀이, 연날리기,
제기차기, 줄넘기, 숨바꼭질, 가위바위보, 풍선, 주사위, 퍼즐, 팽이, 그네, 미끄럼틀, 시소, 롤러코스터, 회전목마, 폭죽, 선물,
생일, 결혼식, 세배, 송편, 보름달, 트로피, 보물상자, 보물지도, 다이아몬드, 동전, 돼지저금통, 잠, 꿈, 눈물, 재채기,
하품, 달리기, 낚시, 캠핑, 등산, 독서, 운전, 쇼핑, 봄, 여름, 가을, 겨울, 바람, 안개, 그림자,
모래성, 허수아비, 모래시계, 새집, 벌집, 어항, 타임머신, 마법지팡이, 블랙홀, 태양계`
  }
};

const cache = {};
function getWords(lang) {
  const key = Object.hasOwn(LISTS, lang) ? lang : 'en';
  return (cache[key] ??= [...new Set(LISTS[key].words.split(',').map(w => w.trim()).filter(Boolean))]);
}
const languages = Object.entries(LISTS).map(([id, l]) => ({ id, label: l.label }));
module.exports = { getWords, languages };
