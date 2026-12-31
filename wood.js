/* Wooden shape puzzle, like the wooden four-in-one boards: a shape cut into painted pieces (a T, an egg, a house, a
   heart, a square of blocks). The finished shape shows for a moment, then the pieces lift out and wait at the side,
   the right way up. They drag them back in to fill the hollow, any way that fits: a piece can go
   anywhere it doesn't overlap another piece or the edge, right place or not, and can be picked up again and moved.
   Only an overlap sends it back to the side. When every piece is in, the hollow is full and it's done; it doesn't have
   to be the way it started. Its colour is said the first time a piece goes in.
   Where a piece lands (land): boards with a grid (squares or triangles, from BOARDS) snap to the grid; on the others
   its corners snap to the corners of the hollow and of the pieces already in, or it stays where it was let go.
   Three levels (LEVELS): 1 the first way it was cut is shown as outlines in faint colours, 4 to 6 pieces; 2 as plain
   outlines, 6 to 9 pieces; 3 just the grid, or an empty hollow, 7 to 13 pieces. The outlines are only a help.
   After a while with nobody touching it, one piece wiggles, and its place glows if what's in so far allows it.
   On level 3 a tap turns a piece: a quarter turn, or a sixth on a triangle grid. One that's in the hollow turns where it
   is if there's room. They start the right way up, so it can be done without turning any. Pieces can't be flipped.
   Hints (boards marked hints: the big square, which can only be filled one way without turning): it starts with one piece's place
   shaded in its colour. As soon as no more than LEFT pieces are still out, a button offers to start again with one
   more place shaded. The oddest shapes come first.
   LINES are the words it says; each can be recorded on the Words tab (phrases), and the recording is used.
   BOARDS is made by tools/wood-boards.py; add new shapes there.
   WoodPuzzle.start({ root, board, level, colours, hint, turn, say(text), sfx(kind), burst(el), onDone({ tries }) })
     board: one of WoodPuzzle.boards(level)       WoodPuzzle.stop() */
(() => {
  const BOARDS = [
    {"name":"T","levels":[1],"w":739,"h":1000,"outline":[0,0,739,0,739,261,522,261,522,1000,261,1000,261,261,0,261],"pieces":[["red",0,[631,261,739,261,739,0,369,0]],["yellow",1,[0,0,0,261,261,261]],["green",2,[369,0,0,0,522,522,522,261,631,261]],["blue",3,[261,261,261,1000,522,1000,522,522]]]},
    {"name":"Tree","levels":[1],"w":745,"h":1000,"outline":[373,0,164,291,238,291,82,545,186,545,0,818,300,818,300,1000,445,1000,445,818,745,818,559,545,664,545,507,291,582,291],"pieces":[["yellow",0,[373,0,164,291,582,291]],["green",1,[238,291,82,545,664,545,507,291]],["blue",2,[186,545,0,818,745,818,559,545]],["red",3,[300,818,300,1000,445,1000,445,818]]]},
    {"name":"Ice cream","levels":[1],"w":391,"h":1000,"outline":[255,91,259,78,260,69,260,60,258,47,253,34,248,27,239,17,228,9,220,5,207,1,198,0,184,1,171,5,159,11,149,20,143,27,139,34,135,42,132,51,131,60,131,69,132,78,135,87,140,97,127,103,108,113,99,120,83,134,69,151,63,160,57,170,49,190,43,211,41,221,39,243,39,254,43,276,45,286,53,307,58,317,46,330,37,341,30,352,23,364,17,376,12,389,8,402,4,415,2,429,0,442,0,456,0,469,2,483,4,496,8,510,12,523,20,541,17,541,196,1000,374,541,372,541,379,523,384,510,387,496,389,483,391,469,391,456,391,442,389,429,387,415,384,402,379,389,374,376,368,364,361,352,354,341,345,330,333,317,339,307,346,286,349,276,352,254,352,243,351,221,349,211,343,190,334,170,322,151,315,143,300,127,283,113,264,103,251,97],"pieces":[["red",0,[255,91,259,78,260,65,259,51,255,38,248,27,242,20,232,11,220,5,207,1,198,0,184,1,171,5,159,11,149,20,141,30,137,38,132,51,131,60,131,69,133,82,137,91,140,97,128,102,263,102,251,97]],["white",1,[128,102,117,108,108,113,99,120,83,134,69,151,63,160,57,170,49,190,43,211,41,221,39,243,39,254,43,276,45,286,53,307,58,317,47,328,344,328,333,317,339,307,343,297,349,276,351,265,352,243,351,221,349,211,343,190,334,170,322,151,308,134,300,127,283,113,274,108,263,102]],["pink",2,[47,328,37,341,30,352,23,364,17,376,12,389,8,402,4,415,2,429,0,442,0,456,0,469,2,483,4,496,8,510,12,523,20,541,372,541,379,523,384,510,387,496,389,483,391,469,391,456,391,442,389,429,387,415,384,402,379,389,374,376,368,364,361,352,354,341,344,328]],["orange",3,[196,541,17,541,196,1000]],["yellow",4,[196,1000,374,541,196,541]]]},
    {"name":"House","levels":[1],"w":1000,"h":1000,"outline":[833,28,708,28,708,185,500,0,0,444,111,444,111,1000,889,1000,889,444,1000,444,833,296],"pieces":[["purple",0,[833,28,708,28,708,185,833,296]],["red",1,[1000,444,500,0,0,444]],["yellow",2,[111,444,111,1000,389,1000,389,653,500,653,500,444]],["orange",3,[611,1000,889,1000,889,444,500,444,500,653,611,653]],["blue",4,[389,1000,611,1000,611,653,389,653]]]},
    {"name":"Boat","levels":[1],"w":1000,"h":905,"outline":[500,0,500,167,179,643,0,643,179,905,821,905,1000,643,905,643],"pieces":[["orange",0,[500,167,179,643,500,643]],["yellow",1,[500,0,500,643,905,643]],["blue",2,[607,643,0,643,179,905,393,905]],["green",3,[393,905,821,905,1000,643,607,643]]]},
    {"name":"Heart","levels":[1,2],"w":1000,"h":914,"outline":[489,75,473,62,457,50,439,39,421,29,403,21,383,14,364,9,344,4,324,1,303,0,283,0,262,1,242,4,222,9,202,14,183,21,164,29,146,39,129,50,113,62,97,75,82,89,69,104,56,121,45,138,34,155,25,174,18,193,11,212,6,232,3,252,1,272,0,293,1,313,3,333,6,354,11,373,18,393,25,412,34,430,45,448,56,465,69,481,86,500,500,914,914,500,931,481,944,465,955,448,966,430,975,412,982,393,989,373,994,354,997,333,999,313,1000,293,999,272,997,252,994,232,989,212,982,193,975,174,966,155,955,138,944,121,931,104,918,89,903,75,887,62,871,50,854,39,836,29,817,21,798,14,778,9,758,4,738,1,717,0,697,0,676,1,656,4,636,9,617,14,597,21,579,29,561,39,543,50,527,62,511,75,500,86],"pieces":[["pink",0,[489,75,473,62,457,50,439,39,421,29,403,21,383,14,364,9,344,4,324,1,303,0,283,0,262,1,242,4,222,9,202,14,183,21,164,29,146,39,129,50,113,62,97,75,82,89,69,104,56,121,45,138,34,155,25,174,18,193,11,212,6,232,3,252,1,272,0,293,1,313,3,333,6,354,11,373,18,393,25,412,34,430,45,448,56,465,69,481,86,500,500,86]],["red",1,[914,500,931,481,944,465,955,448,966,430,975,412,982,393,989,373,994,354,997,333,999,313,1000,293,999,272,997,252,994,232,989,212,982,193,975,174,966,155,955,138,944,121,931,104,918,89,903,75,887,62,871,50,854,39,836,29,817,21,798,14,778,9,758,4,738,1,717,0,697,0,676,1,656,4,636,9,617,14,597,21,579,29,561,39,543,50,527,62,511,75,500,86]],["yellow",2,[86,500,500,500,500,86,500,86]],["orange",3,[500,500,914,500,500,86]],["purple",4,[86,500,500,914,500,500]],["blue",5,[500,914,914,500,500,500]]]},
    {"name":"Egg","levels":[2,3],"w":774,"h":1000,"outline":[774,613,773,640,770,667,765,694,759,720,750,746,740,771,728,795,715,818,700,841,683,862,665,882,646,901,625,918,603,934,580,948,556,961,532,972,506,981,480,989,454,994,427,998,400,1000,373,1000,346,998,320,994,293,989,267,981,242,972,217,961,193,948,171,934,149,918,128,901,109,882,90,862,74,841,59,818,45,795,33,771,23,746,15,720,8,694,4,667,1,640,0,613,2,558,8,503,18,449,31,395,49,343,70,292,95,243,123,195,154,150,189,107,227,66,238,55,251,45,264,36,278,28,293,20,308,14,323,9,339,5,355,2,371,1,387,0,403,1,419,2,435,5,451,9,466,14,481,20,495,28,509,36,523,45,535,55,547,66,585,107,619,150,651,195,679,243,704,292,725,343,742,395,756,449,766,503,772,558],"pieces":[["white",0,[387,0,371,1,355,2,339,5,323,9,308,14,293,20,278,28,264,36,251,45,238,55,227,66,387,227]],["purple",1,[547,66,535,55,523,45,509,36,495,28,481,20,466,14,451,9,435,5,419,2,403,1,387,0,387,227]],["red",2,[227,66,189,107,154,150,123,195,95,243,70,292,49,343,31,395,18,449,8,503,2,558,0,613,387,227]],["orange",3,[774,613,772,558,766,503,756,449,742,395,725,343,704,292,679,243,651,195,619,150,585,107,547,66,387,227]],["yellow",4,[0,613,387,613,387,227]],["blue",5,[387,613,547,613,774,613,387,227]],["purple",6,[547,613,227,613,387,774]],["green",7,[0,613,1,640,4,667,8,694,15,720,23,746,33,771,45,795,59,818,74,841,90,862,109,882,128,901,149,918,171,934,193,948,217,961,242,972,267,981,293,989,320,994,346,998,373,1000,387,1000,387,774,227,613]],["red",8,[387,1000,400,1000,427,998,454,994,480,989,506,981,532,972,556,961,580,948,603,934,625,918,646,901,665,882,683,862,700,841,715,818,728,795,740,771,750,746,759,720,765,694,770,667,773,640,774,613,547,613,387,774]]]},
    {"name":"Circle","levels":[2,3],"w":1000,"h":999,"outline":[1000,500,999,535,995,569,989,604,981,638,970,671,957,703,941,734,924,765,905,794,883,821,860,847,835,871,808,894,780,914,750,933,719,949,687,963,655,975,621,985,587,992,552,997,517,999,483,999,448,997,413,992,379,985,345,975,313,963,281,949,250,933,220,914,192,894,165,871,140,847,117,821,95,794,76,765,59,734,43,703,30,671,19,638,11,604,5,569,1,535,0,500,1,465,5,430,11,396,19,362,30,329,43,296,59,265,76,235,95,206,117,178,140,152,165,128,192,106,220,85,250,67,281,50,313,36,345,24,379,15,413,7,448,2,483,0,517,0,552,2,587,7,621,15,655,24,687,36,719,50,750,67,780,85,808,106,835,128,860,152,883,178,905,206,924,235,941,265,957,296,970,329,981,362,989,396,995,430,999,465],"pieces":[["purple",0,[933,250,924,235,905,206,883,178,860,152,835,128,808,106,780,85,750,67,719,50,687,36,655,24,621,15,587,7,552,2,517,0,500,0,644,250]],["green",1,[500,0,483,0,448,2,413,7,379,15,345,24,313,36,281,50,250,67,220,85,192,106,165,128,140,152,117,178,95,206,76,235,67,250,644,250]],["yellow",2,[67,250,59,265,43,296,30,329,19,362,11,396,5,430,1,465,0,500,1,535,5,569,11,604,19,638,30,671,43,703,59,734,67,749,356,250]],["white",3,[789,500,644,250,500,500]],["orange",4,[933,749,941,734,957,703,970,671,981,638,989,604,995,569,999,535,1000,500,999,465,995,430,989,396,981,362,970,329,957,296,941,265,933,250,644,250]],["pink",5,[67,749,356,750,644,250,356,250]],["blue",6,[933,750,789,500,500,500,356,750]],["red",7,[67,750,76,765,95,794,117,821,140,847,165,871,192,894,220,914,250,933,281,949,313,963,345,975,379,985,413,992,448,997,483,999,517,999,552,997,587,992,621,985,655,975,687,963,719,949,750,933,780,914,808,894,835,871,860,847,883,821,905,794,924,765,933,750]]],"grid":["tri",288.68,250.0,500.0,499.7]},
    {"name":"Fish","levels":[2],"w":1000,"h":618,"outline":[490,0,327,111,297,115,271,120,245,126,220,134,196,142,173,151,151,162,130,173,110,186,92,199,75,213,60,228,46,243,34,259,24,276,15,292,9,310,4,327,1,345,0,363,1,381,4,398,9,416,15,433,24,450,34,466,46,482,60,498,75,513,92,527,110,540,130,552,151,564,173,574,196,583,220,592,245,599,271,605,297,610,324,614,351,616,378,617,406,617,433,616,460,614,487,610,513,605,539,599,564,592,588,583,611,574,634,564,655,552,674,540,693,527,709,513,725,498,738,482,750,466,763,446,1000,618,912,363,1000,108,763,279,750,259,738,243,725,228,709,213,693,199,674,186,655,173,634,162,611,151,588,142,560,133],"pieces":[["red",0,[490,0,327,111,310,114,560,131]],["orange",1,[310,114,297,115,271,120,245,126,220,134,196,142,196,363,480,363,480,126]],["yellow",2,[729,233,725,228,709,213,693,199,674,186,655,173,634,162,611,151,588,142,560,133,560,131,480,126,480,363,729,363]],["green",3,[912,363,1000,108,763,279,750,259,738,243,729,233,729,363]],["blue",4,[196,142,173,151,151,162,130,173,110,186,92,199,75,213,60,228,46,243,34,259,24,276,15,292,9,310,4,327,1,345,0,363,1,381,4,398,9,416,15,433,24,450,34,466,46,482,60,498,75,513,92,527,110,540,130,552,151,564,173,574,196,583]],["purple",5,[196,583,220,592,245,599,271,605,297,610,324,614,351,616,378,617,406,617,433,616,460,614,480,611,480,363,196,363]],["pink",6,[480,611,513,605,539,599,564,592,588,583,611,574,634,564,655,552,674,540,693,527,709,513,725,498,729,493,729,363,480,363]],["white",7,[729,493,738,482,750,466,763,446,1000,618,912,363,729,363]]]},
    {"name":"Rocket","levels":[2],"w":618,"h":1000,"outline":[468,274,462,245,455,217,446,189,435,161,422,135,407,109,391,85,373,61,353,39,332,19,309,0,286,19,265,39,245,61,227,85,211,109,196,135,183,161,172,189,163,217,156,245,150,274,147,304,146,332,146,561,0,756,0,870,146,805,203,805,309,1000,415,805,472,805,618,870,618,756,472,561,472,332,471,304],"pieces":[["red",0,[468,274,462,245,455,217,446,189,435,161,422,135,407,109,391,85,373,61,353,39,332,19,309,0,286,19,265,39,245,61,227,85,211,109,196,135,183,161,172,189,163,217,156,245,150,274,147,304,146,333,472,333,471,304]],["white",1,[146,333,146,561,472,561,472,333]],["blue",2,[146,805,203,805,472,805,146,561]],["green",3,[472,805,472,561,146,561]],["purple",4,[146,561,0,756,0,870,146,805]],["pink",5,[472,805,618,870,618,756,472,561]],["orange",6,[203,805,309,1000,415,805]]]},
    {"name":"Butterfly","levels":[2,3],"w":1000,"h":759,"outline":[546,128,543,119,541,113,537,107,533,102,528,98,523,95,517,92,511,90,505,89,498,88,489,90,483,92,477,95,472,98,467,102,461,110,458,116,456,122,454,131,454,272,410,139,405,125,398,112,391,99,383,87,374,75,364,64,353,54,342,45,330,36,317,28,304,21,291,15,277,10,263,6,248,3,234,1,219,0,204,0,189,1,175,3,160,6,146,10,132,15,119,21,106,28,93,36,81,45,70,54,59,64,49,75,40,87,32,99,25,112,18,125,13,139,8,153,5,167,2,182,1,197,0,211,1,226,2,241,5,255,8,270,13,284,18,297,25,311,32,324,40,336,49,347,59,358,70,369,81,378,93,387,106,395,119,402,132,408,149,413,454,413,454,417,252,433,230,437,208,444,188,454,178,461,160,475,144,491,137,500,125,519,120,530,112,551,109,562,106,585,106,607,109,630,112,641,120,663,125,673,137,692,152,710,160,718,169,725,188,738,208,748,230,755,252,759,275,759,298,757,320,751,341,743,361,732,379,718,394,701,408,683,414,673,423,652,454,556,454,702,454,708,456,715,458,721,461,726,465,731,469,736,474,740,480,743,486,746,495,748,502,748,511,747,520,743,528,738,535,731,541,723,544,715,546,708,546,702,546,556,577,652,586,673,592,683,606,701,613,710,630,725,649,738,670,748,691,755,702,757,725,759,736,759,759,757,781,751,802,743,822,732,831,725,848,710,863,692,869,683,875,673,884,652,891,630,894,607,894,596,894,585,891,562,888,551,880,530,869,509,856,491,848,482,831,467,822,461,802,449,781,441,759,435,748,433,546,417,546,413,851,413,868,408,881,402,894,395,907,387,919,378,930,369,941,358,951,347,960,336,968,324,975,311,982,297,987,284,992,270,995,255,998,241,999,226,1000,211,999,197,998,182,995,167,992,153,987,139,982,125,975,112,968,99,960,87,951,75,941,64,930,54,919,45,907,36,894,28,881,21,868,15,854,10,840,6,825,3,811,1,796,0,781,0,766,1,752,3,737,6,723,10,709,15,696,21,683,28,670,36,658,45,647,54,636,64,626,75,617,87,609,99,602,112,595,125,590,139,546,272,546,134],"pieces":[["pink",0,[454,272,410,139,405,125,398,112,391,99,383,87,374,75,364,64,353,54,342,45,330,36,317,28,304,21,291,15,277,10,263,6,248,3,234,1,219,0,204,0,189,1,175,3,160,6,146,10,132,15,119,21,106,28,93,36,81,45,70,54,59,64,49,75,40,87,28,107,454,398]],["orange",1,[972,107,960,87,951,75,941,64,930,54,919,45,907,36,894,28,881,21,868,15,854,10,840,6,825,3,811,1,796,0,781,0,766,1,752,3,737,6,723,10,709,15,696,21,683,28,670,36,658,45,647,54,636,64,626,75,617,87,609,99,602,112,595,125,590,139,546,272,546,398]],["purple",2,[28,107,18,125,13,139,8,153,5,167,2,182,1,197,0,211,1,226,2,241,5,255,8,270,13,284,18,297,25,311,32,324,40,336,49,347,59,358,70,369,81,378,93,387,106,395,119,402,132,408,149,413,454,413,454,398]],["red",3,[546,413,851,413,868,408,881,402,894,395,907,387,919,378,930,369,941,358,951,347,960,336,968,324,975,311,982,297,987,284,992,270,995,255,998,241,999,226,1000,211,999,197,998,182,995,167,992,153,987,139,982,125,972,107,546,398]],["yellow",4,[546,128,543,119,541,113,535,105,531,100,523,95,514,91,505,89,498,88,489,90,480,93,472,98,467,102,463,107,458,116,455,125,454,131,454,705,455,711,458,721,461,726,467,734,472,738,480,743,486,746,495,748,505,748,514,746,523,742,531,736,535,731,541,723,544,715,546,705,546,134]],["green",5,[454,417,252,433,230,437,208,444,188,454,169,467,152,482,137,500,125,519,120,530,112,551,109,562,106,585,106,596,106,607,109,630,116,652,125,673,131,683,137,692,152,710,169,725,178,732,198,743,219,751,230,755,241,757,264,759,275,759,298,757,309,755,330,748,341,743,361,732,370,725,387,710,394,701,408,683,419,663,423,652,454,556]],["blue",6,[546,556,577,652,586,673,599,692,606,701,621,718,639,732,659,743,670,748,691,755,702,757,725,759,736,759,759,757,770,755,792,748,802,743,822,732,831,725,848,710,863,692,875,673,880,663,888,641,891,630,894,607,894,596,894,585,891,562,888,551,880,530,869,509,863,500,848,482,831,467,822,461,812,454,792,444,770,437,748,433,546,417]]]},
    {"name":"Square","levels":[2,3],"w":1000,"h":1000,"outline":[1000,0,1000,1000,0,1000,0,0],"pieces":[["blue",0,[1000,0,0,0,500,500]],["orange",1,[1000,500,1000,0,750,250]],["red",2,[0,0,0,1000,500,500]],["yellow",3,[750,250,500,500,750,750,1000,500]],["pink",4,[500,500,250,750,750,750]],["green",5,[500,1000,1000,1000,1000,500,1000,500]],["purple",6,[0,1000,500,1000,750,750,250,750]]],"grid":["sqx",250.0,250.0,0.0,0.0]},
    {"name":"Star","levels":[3],"w":866,"h":1000,"outline":[722,500,866,750,577,750,433,1000,289,750,0,750,144,500,0,250,289,250,433,0,577,250,866,250],"pieces":[["red",0,[433,0,289,250,577,250]],["orange",1,[0,250,144,500,289,250]],["yellow",1,[866,250,577,250,722,500]],["green",3,[577,250,289,250,433,500,722,500]],["blue",4,[144,500,289,750,433,500,289,250]],["purple",5,[577,750,722,500,433,500,289,750]],["pink",0,[0,750,289,750,144,500]],["white",0,[866,750,722,500,577,750]],["red",1,[433,1000,577,750,289,750]]],"grid":["tri",288.68,250.0,433.01,500.0]},
    {"name":"Big square","levels":[3],"w":1000,"h":1000,"outline":[1000,0,1000,1000,0,1000,0,0],"pieces":[["yellow",0,[625,0,125,0,125,125,500,125,500,250,625,250]],["orange",1,[1000,375,1000,0,625,0,625,125,875,125,875,375]],["blue",2,[125,0,0,0,0,500,125,500,125,375,250,375,250,250,125,250]],["orange",3,[125,125,125,250,250,250,250,500,375,500,375,250,500,250,500,125]],["white",4,[625,125,625,375,750,375,750,500,875,500,875,125]],["green",5,[625,250,375,250,375,375,500,375,500,500,625,500,625,625,750,625,750,375,625,375]],["yellow",6,[0,500,0,875,125,875,125,625,250,625,250,375,125,375,125,500]],["red",7,[375,375,375,500,250,500,250,625,375,625,375,750,500,750,500,625,625,625,625,500,500,500,500,375]],["orange",8,[750,500,750,625,500,625,500,750,625,750,625,875,750,875,750,750,875,750,875,500]],["blue",9,[875,1000,1000,1000,1000,375,875,375]],["purple",10,[0,875,0,1000,250,1000,250,750,375,750,375,625,125,625,125,875]],["pink",11,[250,1000,500,1000,500,750,250,750]],["green",12,[500,1000,875,1000,875,750,750,750,750,875,625,875,625,750,500,750]]],"grid":["sq",125.0,125.0,0.0,0.0],"hints":true}
  ];   // end of BOARDS
  const LINES = { start: 'Puzzle!', go: 'Put it together!', hint: 'Need a hint?', turn: 'Tap to turn!', done: 'You did it!' };
  for (const b of BOARDS) { LINES[b.name] = b.name + '!'; for (const p of b.pieces) LINES[p[0]] = p[0][0].toUpperCase() + p[0].slice(1) + '!'; }
  const LEVELS = { 1: { lines: true, tint: true }, 2: { lines: true }, 3: { grid: true } };
  const PAINT = { red: ['#d8323a', '#97191f'], orange: ['#f4702c', '#b04711'], yellow: ['#f7d52c', '#b8960c'], green: ['#4fa65b', '#2c6c37'], blue: ['#1b78c8', '#0c4a81'], purple: ['#74358f', '#471a5b'], pink: ['#ee5078', '#a82a4c'], white: ['#f4f5f8', '#a9afbb'] };
  const TOP = 44, PAD = 16, IDLE = 20000, DEEP = 5;   // DEEP: how thick the pieces look, px
  const LEFT = 3;
  const SLACK = 9, STEP = 14, SNAP = 55, NUDGE = 110;   // in the board's units (its longer side is 1000): the overlap that's let pass; how finely it's checked; how near corners snap; how far a piece that overlaps can be moved over to fit
  const CSS = `
  .wd { position: absolute; inset: 0; overflow: hidden; background: #e7cda4; touch-action: none; user-select: none; -webkit-user-select: none; }
  .wd svg { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; transform-origin: 0 0; }
  .wd .grain { width: 100%; height: 100%; }
  .wd .piece { will-change: transform; transition: transform .35s cubic-bezier(.3,1.2,.5,1); }
  .wd .piece.out { transition: transform .8s cubic-bezier(.3,.9,.4,1); }
  .wd .piece.held { transition: none; }
  .wd .piece.in { transition: transform .13s; }
  .wd .piece > g { transform-box: fill-box; transform-origin: center; }
  .wd .piece .deep, .wd .piece .shade { transition: opacity .15s; }
  .wd .piece.home .deep, .wd .piece.home .shade { opacity: 0; }
  .wd .piece.wig > g { animation: wdWig .5s ease-in-out 4; }
  @keyframes wdWig { 25% { transform: rotate(-7deg) scale(1.08); } 75% { transform: rotate(7deg) scale(1.08); } }
  .wd .piece.spin > g { animation: wdSpin .22s ease-out; }
  @keyframes wdSpin { from { transform: rotate(var(--from)); } }
  .wd .piece.stiff > g { animation: wdStiff .3s; }
  @keyframes wdStiff { 30% { transform: rotate(8deg); } 70% { transform: rotate(-5deg); } }
  .wd .piece.click > g { animation: wdClick .35s; }
  @keyframes wdClick { 40% { transform: scale(1.05); } }
  .wd .spot { opacity: 0; }
  .wd .spot.on { animation: wdSpot 1s ease-in-out 2; }
  .wd .spot path { fill: rgba(255,235,59,.6); stroke: #ffb300; stroke-width: 5; }
  @keyframes wdSpot { 50% { opacity: 1; } }
  .wd .all { position: absolute; inset: 0; pointer-events: none; }
  .wd .more { position: absolute; z-index: 5; height: 64px; display: flex; align-items: center; justify-content: center; gap: 12px; border: 0; border-radius: 32px; background: #1b78c8; color: #fff; font: 700 22px system-ui, sans-serif; box-shadow: 0 5px 0 #0c4a81; cursor: pointer; animation: wdMore 1.6s ease-in-out infinite; }
  .wd .more[hidden] { display: none; }
  @keyframes wdMore { 50% { transform: scale(1.04); } }
  .wd.done .all { animation: wdDone .7s ease-in-out 3; }
  @keyframes wdDone { 0%, 100% { transform: none; } 40% { transform: scale(1.05) rotate(-2deg); } 70% { transform: scale(1.02) rotate(2deg); } }
  `;
  const GOOD = 0.78;   // how big the pieces beside the board should be, compared with on it
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const spoken = (p, lo, hi) => Promise.all([Promise.race([Promise.resolve(p), sleep(hi)]), sleep(lo)]);
  const path = (pts, k = 1, dx = 0, dy = 0) => { let d = ''; for (let i = 0; i < pts.length; i += 2) d += (i ? 'L' : 'M') + ((pts[i] - dx) * k).toFixed(1) + ' ' + ((pts[i + 1] - dy) * k).toFixed(1); return d + 'Z'; };
  let st = null, uid = 0;

  // pale wood, with long wavy lines of grain
  function grain() {
    let d = '';
    for (let y = -20; y < 1020; y += 9 + Math.random() * 26) { let line = `M-10 ${y.toFixed(0)}`; for (let x = 0; x < 1000; x += 250) line += ` q125 ${(Math.random() * 22 - 11).toFixed(0)} 250 ${(Math.random() * 10 - 5).toFixed(0)}`; d += `<path d="${line}" stroke-width="${(1 + Math.random() * 3).toFixed(1)}" opacity="${(0.12 + Math.random() * 0.25).toFixed(2)}"/>`; }
    return `<svg class="grain" viewBox="0 0 980 1000" preserveAspectRatio="none" fill="none" stroke="#c39a63">${d}</svg>`;
  }

  async function start(o) {
    stop();
    if (!document.getElementById('wdCss')) { const c = document.createElement('style'); c.id = 'wdCss'; c.textContent = CSS; document.head.appendChild(c); }
    const b = o.board, wrap = document.createElement('div'); wrap.className = 'wd'; o.root.appendChild(wrap);
    wrap.innerHTML = grain() + '<div class="all"><svg class="hollow"></svg><svg class="spot"><path/></svg></div><button class="more" hidden><span style="font-size:30px">💡</span>Start again with a new hint</button>';
    const s = st = { o, b, lv: LEVELS[o.level] || LEVELS[1], wrap, all: wrap.querySelector('.all'), id: ++uid, ready: false, drags: new Map(), tries: 1, z: 10, last: Date.now(), more: wrap.querySelector('.more'), hints: b.hints && !(LEVELS[o.level] || {}).lines ? 1 : 0, turn: o.level === 3 && o.turn !== false ? (b.grid && b.grid[0] === 'tri' ? 60 : 90) : 0 };
    s.pieces = b.pieces.map(([col, same, pts]) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); el.setAttribute('class', 'piece home'); s.all.appendChild(el);
      return shape({ col, same, cut: pts, el, at: null }, pts);   // cut: how it was cut; at: how far it is from there, when it's in the hollow
    });
    s.edge = corners(b.outline);
    s.odd = s.pieces.slice().sort((p, q) => q.corners.length - p.corners.length);   // the order the hints come in
    s.more.addEventListener('click', () => again(s));
    s.order = shuffle(s.pieces);
    s.onSize = () => { clearTimeout(s.sizeT); s.sizeT = setTimeout(() => { if (st === s) { for (const p of s.drags.values()) { p.held = null; p.el.classList.remove('held'); } s.drags.clear(); layout(s); } }, 120); };
    addEventListener('resize', s.onSize);
    wrap.addEventListener('pointerdown', e => down(s, e));
    wrap.addEventListener('pointermove', e => move(s, e));
    wrap.addEventListener('pointerup', e => up(s, e));
    wrap.addEventListener('pointercancel', e => up(s, e));
    layout(s);
    // the finished shape first, then the pieces lift out
    await spoken((async () => { await o.say(LINES[b.name]); if (st === s) await o.say(LINES.start); })(), 1900, 3200); if (st !== s) return;
    s.pieces.forEach(p => p.el.classList.add('out'));
    s.out = true;
    for (const p of shuffle(s.pieces)) { p.el.classList.remove('home'); place(s, p); o.sfx('pop'); await sleep(700 / s.pieces.length); if (st !== s) return; }
    o.say(LINES.go);
    await sleep(700); if (st !== s) return;
    if (s.turn) setTimeout(() => st === s && s.ready && o.say(LINES.turn), 900);
    s.pieces.forEach(p => p.el.classList.remove('out'));
    s.ready = true; s.last = Date.now();
    s.idle = setInterval(() => idle(s), 1000);
  }

  // everything worked out from a piece's outline
  function shape(p, pts) {
    const xs = pts.filter((_, i) => i % 2 === 0), ys = pts.filter((_, i) => i % 2), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    return Object.assign(p, { pts, x0, y0, w, h, cx: x0 + w / 2, cy: y0 + h / 2, corners: corners(pts), dots: dots(pts, x0, y0, w, h) });
  }
  // turned a deg from how it was cut, about a point of the grid, so it still sits on the grid
  function turned(s, p, a) {
    const g = s.b.grid, ox = g ? g[3] : 0, oy = g ? g[4] : 0, c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180);
    p.angle = a; if (!a) return shape(p, p.cut);
    const out = []; for (let i = 0; i < p.cut.length; i += 2) { const x = p.cut[i] - ox, y = p.cut[i + 1] - oy; out.push(ox + x * c - y * n, oy + x * n + y * c); }
    return shape(p, out);
  }
  // a tap: turn it. In the hollow it turns where it is, if there's room there; otherwise it just gives a little
  function spin(s, p) {
    const was = p.angle || 0, at = p.at, mx = at && p.cx + at.x, my = at && p.cy + at.y;
    turned(s, p, (was + s.turn) % 360);
    if (at) {
      p.at = null; const to = land(s, p, mx - p.cx, my - p.cy);
      if (!to) { turned(s, p, was); p.at = at; p.el.classList.remove('stiff'); void p.el.getBoundingClientRect(); p.el.classList.add('stiff'); s.o.sfx('nope'); return; }
      p.at = to;
    }
    draw(s, p); p.el.style.setProperty('--from', -s.turn + 'deg'); p.el.classList.remove('spin', 'click', 'wig', 'stiff'); void p.el.getBoundingClientRect(); p.el.classList.add('spin');
    place(s, p); s.o.sfx('pop');
  }

  function draw(s, p) {
    const k = s.k;
    const d = p.d = path(p.pts, k, p.cx, p.cy), [top, side] = PAINT[p.col], id = `wdP${s.id}_${s.pieces.indexOf(p)}`;
    p.el.innerHTML = `<g><path class="shade" d="${d}" fill="#000" opacity=".22" transform="translate(3 ${DEEP + 5})"/><path class="deep" d="${d}" fill="${side}" stroke="${side}" stroke-width="1.5" stroke-linejoin="round" transform="translate(0 ${DEEP})"/>
      <clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${top}"/>
      <g clip-path="url(#${id})" fill="none" stroke-linejoin="round"><path d="${d}" stroke="${side}" stroke-width="3.5"/><path d="${d}" stroke="#fff" stroke-opacity=".45" stroke-width="4" transform="translate(1.5 2.5)"/></g></g>`;
    }

  /* ---------- sizes: everything is worked out again if the screen changes ---------- */
  function layout(s) {
    const W = s.wrap.clientWidth, H = s.wrap.clientHeight; if (!W || !H) return;
    const b = s.b, wide = W >= H;
    /* The board and the pieces beside it. Every piece is shown smaller by the same amount (s.mini), so a big one looks big
       before it's picked up, and as little as possible: they're fitted together by their real shapes (pack), and the board
       itself gives up a little of its size when that lets the pieces be at least GOOD of their full size. */
    const most = wide ? Math.min((W * 0.56 - 60) / b.w, (H - TOP - 50) / b.h) : Math.min((W - 80) / b.w, ((H - TOP) * 0.52 - 40) / b.h), room = s.hints ? 84 : 0;   // room: for the hint button under the pieces
    const side = q => wide ? { x: b.w * q + 74, y: TOP + 6, w: W - b.w * q - 74 - PAD, h: H - TOP - 6 - PAD - room } : { x: PAD, y: TOP + 14 + b.h * q + 30, w: W - 2 * PAD, h: H - TOP - 44 - b.h * q - PAD - room };
    let fit = s.fitFor === W + 'x' + H ? s.fit : null;   // worked out once for a screen size, so nothing changes size part way through
    if (!fit) for (const f of [1, 0.95, 0.9, 0.85, 0.8]) { const got = pack(s, most * f, side(most * f), fit ? fit.m + 0.03 : 0.3); if (got) fit = { ...got, f }; if (fit && fit.m >= GOOD) break; }
    s.fit = fit; s.fitFor = W + 'x' + H;
    const k = s.k = most * (fit ? fit.f : 0.8), a = side(k);
    const bw = b.w * k, bh = b.h * k;
    const bx = s.bx = wide ? 37 : (W - bw) / 2, by = s.by = wide ? TOP + (H - TOP - bh) / 2 - 8 : TOP + 14;
    s.wrap.querySelector('.spot').classList.remove('on');
    // the hollow, darker wood with a shadow along its top edge, and the places in it
    const c = 'wdClip' + s.id, out = path(b.outline, k);
    const hollow = s.wrap.querySelector('.hollow'); hollow.style.transform = `translate(${bx}px, ${by}px)`;
    hollow.innerHTML = `<clipPath id="${c}"><path d="${out}"/></clipPath>
      <path d="${out}" fill="#fff6e4" stroke="#fff6e4" stroke-width="5" stroke-linejoin="round" transform="translate(0 2)" opacity=".8"/><path d="${out}" fill="#b98d57" stroke="#6d4a24" stroke-width="4" stroke-linejoin="round"/>
      <g clip-path="url(#${c})">${s.pieces.map(p => s.lv.tint ? `<path d="${path(p.cut, k)}" fill="#fff" opacity=".65"/><path d="${path(p.cut, k)}" fill="${PAINT[p.col][0]}" opacity=".5"/>` : '').join('')}
      ${s.pieces.map(p => s.lv.lines ? `<path d="${path(p.cut, k)}" fill="none" stroke="#5b3a18" stroke-opacity=".75" stroke-width="2.5" stroke-linejoin="round"/>` : '').join('')}
      ${s.odd.slice(0, s.hints).map(p => `<path d="${path(p.cut, k)}" fill="#fff" opacity=".45"/><path d="${path(p.cut, k)}" fill="${PAINT[p.col][0]}" opacity=".5"/>`).join('')}
      ${s.lv.grid && b.grid ? `<path d="${gridLines(b, k)}" fill="none" stroke="#5b3a18" stroke-opacity=".5" stroke-width="2"/>` : ''}
      <path d="${out}" fill="none" stroke="#3b230c" stroke-opacity=".35" stroke-width="12" transform="translate(0 2)"/></g>`;
    for (const p of s.pieces) draw(s, p);
    if (!s.more.hidden) { const w = Math.min(a.w, 380); Object.assign(s.more.style, { width: w + 'px', left: a.x + (a.w - w) / 2 + 'px', top: a.y + a.h + 14 + 'px' }); }
    s.mini = fit ? fit.m : 0.3;
    if (fit) fit.at.forEach(([p, x, y]) => { if (!p.free) { p.x = x; p.y = y; } });
    for (const p of s.pieces) { if (p.free) { p.x = clamp(p.x, a.x + 20, a.x + a.w - 20); p.y = clamp(p.y, a.y + 20, a.y + a.h - 20); } place(s, p); }
  }
  // a place for every piece in the space beside the board, none over another, with all of them m of their full size (k); the biggest m that works, from 1 down to low
  function pack(s, k, a, low) {
    const C = 13, cols = Math.floor(a.w / C), rows = Math.floor(a.h / C); if (cols < 4 || rows < 4) return null;
    const list = s.order.slice().sort((p, q) => q.w * q.h - p.w * p.h);
    for (let m = 1; m >= low; m -= 0.03) {
      const z = k * m, taken = new Uint8Array(cols * rows), at = [];
      const ok = list.every(p => {
        // the squares of the grid it covers, with a small gap round it
        const w = Math.ceil((p.w * z + 12) / C), h = Math.ceil((p.h * z + 12 + DEEP) / C), on = []; if (w > cols || h > rows) return false;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (away(p.pts, p.cx + ((x + 0.5 - w / 2) * C) / z, p.cy + ((y + 0.5 - h / 2) * C - DEEP / 2) / z) * z < 9) on.push(y * cols + x);
        for (let y = 0; y <= rows - h; y++) for (let x = 0; x <= cols - w; x++) {
          const o = y * cols + x; if (on.some(i => taken[o + i])) continue;
          on.forEach(i => { taken[o + i] = 1; }); at.push([p, (x + w / 2) * C, (y + h / 2) * C - DEEP / 2, x, y, w, h]); return true;
        }
        return false;
      });
      if (!ok) continue;
      // in the middle of the space, not up in its corner
      const dx = (a.w - Math.max(...at.map(q => q[3] + q[5])) * C) / 2, dy = (a.h - Math.max(...at.map(q => q[4] + q[6])) * C) / 2;
      return { m, at: at.map(([p, x, y]) => [p, a.x + x + dx, a.y + y + dy]) };
    }
    return null;
  }
  // the middle of a piece on the screen when it's in the hollow
  const inX = (s, p, at) => s.bx + (p.cx + at.x) * s.k, inY = (s, p, at) => s.by + (p.cy + at.y) * s.k;
  function place(s, p) {
    const held = p.held, at = !held && (p.at || (s.out ? null : { x: 0, y: 0 }));
    const x = at ? inX(s, p, at) : held ? held.x : p.x, y = at ? inY(s, p, at) : held ? held.y : p.y;
    p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${at || held ? 1 : s.mini.toFixed(2)})`;
  }

  /* ---------- where a piece can go ---------- */
  // the real corners of a shape: not the points along a curve
  function corners(pts) {
    const n = pts.length / 2, out = [], P = i => [pts[2 * ((i + n) % n)], pts[2 * ((i + n) % n) + 1]];
    for (let i = 0; i < n; i++) { const [a, b, c] = [P(i - 1), P(i), P(i + 1)], t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) > 0.25) out.push(b); }
    return out;
  }
  function inside(pts, x, y) {
    let on = false;
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) if ((pts[i + 1] > y) !== (pts[j + 1] > y) && x < (pts[j] - pts[i]) * (y - pts[i + 1]) / (pts[j + 1] - pts[i + 1]) + pts[i]) on = !on;
    return on;
  }
  // points all over a piece, kept in a little from its edge, to see what it would lie on
  function dots(pts, x0, y0, w, h) {
    const out = [];
    for (let y = y0 + SLACK; y < y0 + h; y += STEP) for (let x = x0 + SLACK; x < x0 + w; x += STEP) if (inside(pts, x, y) && away(pts, x, y, true) >= SLACK) out.push([x, y]);
    return out;
  }
  // moved by x, y, does it lie inside the hollow and off the other pieces?
  function fits(s, p, x, y) {
    if (!p.dots.every(d => inside(s.b.outline, d[0] + x, d[1] + y))) return false;
    return s.pieces.every(q => {
      if (q === p || !q.at) return true;
      const dx = x - q.at.x, dy = y - q.at.y;   // p as q sees it
      if (p.x0 + dx > q.x0 + q.w || q.x0 > p.x0 + p.w + dx || p.y0 + dy > q.y0 + q.h || q.y0 > p.y0 + p.h + dy) return true;
      return !p.dots.some(d => inside(q.pts, d[0] + dx, d[1] + dy)) && !q.dots.some(d => inside(p.pts, d[0] - dx, d[1] - dy));
    });
  }
  // let go x, y away from where it was cut: where it ends up, or null if it can't go there
  function land(s, p, x, y) {
    const g = s.b.grid, far = c => Math.hypot(c.x - x, c.y - y);
    if (g) {
      const [kind, a, h] = g, list = [], r0 = Math.round(y / h);
      for (let r = r0 - 1; r <= r0 + 1; r++) { const shift = kind === 'tri' ? r * a / 2 : 0, c0 = Math.round((x - shift) / a); for (let c = c0 - 1; c <= c0 + 1; c++) list.push({ x: c * a + shift, y: r * h }); }
      return list.filter(c => far(c) < a * 0.85).sort((m, n) => far(m) - far(n)).find(c => fits(s, p, c.x, c.y)) || null;
    }
    const to = [...s.edge, ...s.pieces.filter(q => q.at && q !== p).flatMap(q => q.corners.map(c => [c[0] + q.at.x, c[1] + q.at.y]))];
    const list = p.angle ? [] : [{ x: 0, y: 0 }]; for (const c of p.corners) for (const o of to) list.push({ x: o[0] - c[0], y: o[1] - c[1] });
    // nearest first, but the more corners that meet the better
    const near = list.filter(c => far(c) < NUDGE); for (const c of near) c.score = far(c) - 15 * p.corners.filter(m => to.some(o => Math.hypot(m[0] + c.x - o[0], m[1] + c.y - o[1]) < 5)).length;
    near.sort((m, n) => m.score - n.score);
    return near.find(c => far(c) < SNAP && fits(s, p, c.x, c.y)) || (fits(s, p, x, y) ? { x, y } : near.find(c => fits(s, p, c.x, c.y)) || null);
  }
  function gridLines(b, k) {
    const [kind, a, h, ox, oy] = b.grid, L = 2400, line = (x, y, u, v) => `M${((x - u * L) * k).toFixed(1)} ${((y - v * L) * k).toFixed(1)}L${((x + u * L) * k).toFixed(1)} ${((y + v * L) * k).toFixed(1)}`; let d = '';
    for (let i = -20; i <= 20; i++) {
      d += line(ox, oy + i * h, 1, 0);
      if (kind !== 'tri') d += line(ox + i * a, oy, 0, 1);
      if (kind !== 'sq') { const u = kind === 'tri' ? a / 2 : a, n = Math.hypot(u, h); d += line(ox + i * a, oy, u / n, h / n) + line(ox + i * a, oy, -u / n, h / n); }
    }
    return d;
  }

  /* ---------- dragging ---------- */
  const where = (s, e) => { const r = s.wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // how far a point (in the board's units) is from a piece: 0 inside it
  function away(pts, x, y, edge) {   // edge: how far from its edge, inside too
    let inside = false, best = 1e9;
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      const ax = pts[i], ay = pts[i + 1], bx = pts[j], by = pts[j + 1];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
      const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
    }
    return inside && !edge ? 0 : best;
  }
  function down(s, e) {
    if (st !== s || e.target.closest('.more')) return;
    s.last = Date.now();
    if (!s.ready) return;
    e.preventDefault();
    // the piece under the finger (the one on top, if two are), or the nearest within a fingertip
    const q = where(s, e), spot = p => p.at ? { x: inX(s, p, p.at), y: inY(s, p, p.at), m: 1 } : { x: p.x, y: p.y, m: s.mini }; let best = null, bd = 26;
    for (const p of s.pieces) if (!p.held) {
      const c = spot(p), sc = s.k * c.m, d = away(p.pts, (q.x - c.x) / sc + p.cx, (q.y - c.y) / sc + p.cy) * sc;
      if (d < bd || (d === 0 && bd === 0 && (+p.el.style.zIndex || 0) > (+best.el.style.zIndex || 0))) { bd = d; best = p; }
    }
    if (!best) return;
    try { s.wrap.setPointerCapture(e.pointerId); } catch (err) {}
    // it stays held by the same spot, a little above the finger so it can be seen
    const c = spot(best); best.gx = (c.x - q.x) / c.m; best.gy = (c.y - q.y) / c.m - 14; best.was = best.at; best.at = null; best.tap = s.turn ? { x: q.x, y: q.y, t: Date.now() } : null;
    best.held = { x: q.x + best.gx, y: q.y + best.gy }; s.drags.set(e.pointerId, best);
    best.el.classList.remove('wig', 'in', 'click', 'home'); best.el.classList.add('held'); best.el.style.zIndex = 1000 + ++s.z;
    s.o.sfx('pop'); place(s, best);
  }
  function move(s, e) {
    const p = s.drags.get(e.pointerId); if (!p) return;
    s.last = Date.now();
    const q = where(s, e); if (p.tap && Math.hypot(q.x - p.tap.x, q.y - p.tap.y) > 14) p.tap = null;
    p.held = { x: q.x + p.gx, y: q.y + p.gy }; place(s, p);
  }
  function up(s, e) {
    const p = s.drags.get(e.pointerId); if (!p) return;
    s.drags.delete(e.pointerId); s.last = Date.now();
    const { x, y } = p.held; p.held = null; p.el.classList.remove('held');
    if (st !== s) return;
    if (p.tap && Date.now() - p.tap.t < 450 && e.type !== 'pointercancel') { p.at = p.was; if (p.at) { p.el.classList.add('home'); p.el.style.zIndex = 1; } else p.el.style.zIndex = 10 + ++s.z; place(s, p); spin(s, p); return; }
    const u = (x - s.bx) / s.k, v = (y - s.by) / s.k, over = u > -30 && u < s.b.w + 30 && v > -30 && v < s.b.h + 30, lost = e.type === 'pointercancel';
    const at = over && !lost && land(s, p, u - p.cx, v - p.cy);
    if (at) {
      p.at = at; p.free = false; p.el.classList.add('in', 'click', 'home'); p.el.style.zIndex = 1; place(s, p); s.o.sfx('squeak');
      if (s.pieces.every(q => q.at)) { finish(s); return; }
      if (offer(s)) { p.said = true; return; }
      if (s.o.colours !== false && !p.said) { p.said = true; s.o.say(LINES[p.col]); }
      return;
    }
    p.el.style.zIndex = 10 + ++s.z;
    if (over && !lost) { s.tries++; s.o.sfx('nope'); }   // it would overlap: back to the side
    else if (!lost) { p.free = true; p.x = clamp(x, 30, s.wrap.clientWidth - 30); p.y = clamp(y, 30, s.wrap.clientHeight - 30); }
    place(s, p);
  }
  // nobody has touched it for a while: one piece wiggles. Its place glows too, as long as the pieces in so far are where they were cut
  function idle(s) {
    if (st !== s || s.o.hint === false || s.drags.size || Date.now() - s.last < IDLE || !s.wrap.offsetParent) return;
    s.last = Date.now() - IDLE / 2;   // again in half the time
    const p = shuffle(s.pieces.filter(x => !x.at))[0]; if (!p) return;
    p.el.classList.remove('wig'); void p.el.getBoundingClientRect(); p.el.classList.add('wig'); p.el.style.zIndex = 10 + ++s.z;
    if (p.angle || s.pieces.some(q => q.at && q.angle && !s.hints)) return;
    if (s.hints ? s.odd.indexOf(p) >= s.hints || !fits(s, p, 0, 0) : !s.pieces.every(q => !q.at || Math.hypot(q.at.x, q.at.y) < 5)) return;   // with hints, only a place that's already shaded
    const sp = s.wrap.querySelector('.spot'), to = { x: 0, y: 0 };
    sp.querySelector('path').setAttribute('d', p.d); sp.style.zIndex = 5; sp.style.transform = `translate(${inX(s, p, to)}px, ${inY(s, p, to)}px)`;
    sp.classList.remove('on'); void sp.getBoundingClientRect(); sp.classList.add('on');
  }
  // nearly all the pieces are in: offer to start again with one more hint
  function offer(s) {
    if (!s.hints || s.hints >= s.pieces.length || !s.more.hidden || s.pieces.filter(p => !p.at).length > LEFT) return false;
    s.more.hidden = false; layout(s); s.o.say(LINES.hint); return true;
  }
  function again(s) {
    if (st !== s || !s.ready || s.more.hidden) return;
    s.more.hidden = true; s.hints++; s.last = Date.now(); s.drags.clear();
    s.wrap.querySelector('.spot').classList.remove('on');
    for (const p of s.pieces) { p.at = p.held = null; p.free = false; if (p.angle) turned(s, p, 0); p.el.classList.remove('home', 'in', 'click', 'held', 'wig'); p.el.classList.add('out'); p.el.style.zIndex = 10 + ++s.z; }
    layout(s); s.o.sfx('pop'); s.o.say(LINES.go);
    setTimeout(() => s.pieces.forEach(p => p.el.classList.remove('out')), 800);
  }
  async function finish(s) {
    s.more.hidden = true;
    s.ready = false; clearInterval(s.idle);
    await sleep(350); if (st !== s) return;
    s.all.style.transformOrigin = `${s.bx + s.b.w * s.k / 2}px ${s.by + s.b.h * s.k / 2}px`;
    s.wrap.classList.add('done');
    const hollow = s.wrap.querySelector('.hollow');
    s.o.sfx('home'); s.o.burst(hollow); setTimeout(() => st === s && s.o.burst(hollow), 700);
    await spoken((async () => { await s.o.say(LINES.done); if (st === s) await s.o.say(LINES[s.b.name]); })(), 3000, 4500); if (st !== s) return;
    const o = s.o, r = { tries: s.tries }; stop(); o.onDone(r);
  }
  function stop() {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.idle); clearTimeout(s.sizeT); removeEventListener('resize', s.onSize); s.wrap.remove();
  }
  window.WoodPuzzle = { start, stop, boards: level => BOARDS.filter(b => b.levels.includes(level)), BOARDS, LINES, LEVELS, _land: land, _fits: fits, _st: () => st };
})();
