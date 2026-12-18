// The scroll scene, spelling tables and offline film use the same readings.
const riverTones = [
  [1,"陰平","yin level","33","燈","d","ang"],
  [2,"陰上","yin rising","453","水","s","eu"],
  [3,"陰去","yin departing","51","唱","q","ieh"],
  [4,"陰入","yin entering","323","客","k","a"],
  [5,"陽平","yang level","31","橋","jj","ia"],
  [6,"陽上","yang rising","14","柳","l","ou"],
  [7,"陽去","yang departing","22","話","hh","u"],
  [8,"陽入","yang entering","212","月","nj","yu"]
].map(([number,zh,en,pitch,glyph,initial,final])=>({
  number,zh,en,pitch,glyph,initial,final,
  reading:initial+final+number,
  label:initial+final+"⁰¹²³⁴⁵⁶⁷⁸"[number]
}));

// Follow the boat past the willows and the bridge. Keep the reference
// tables in numerical order so they remain easy to look up.
const passageTones=[2,6,5,4,3,1,8,7].map(n=>riverTones[n-1]);

// The initial ripple resolves over the first six seconds. Subsequent tones
// each have a short transition followed by a full stroke, in either direction.
function riverToneAt(time) {
  const index=Math.min(riverTones.length-1,Math.max(0,Math.floor((time-34)/2)));
  const start=index ? 34+index*2 : 30;
  const progress=Math.min(1,Math.max(0,(time-start)/(index?1.55:4.8)));
  return {index,progress,tone:passageTones[index]};
}
function pitchAt(pitch,u) {
  const pos=u*(pitch.length-1),i=Math.min(pitch.length-2,Math.floor(pos));
  return Number(pitch[i])+(pitch[i+1]-pitch[i])*(pos-i);
}
if(typeof module!=="undefined")module.exports={riverTones,passageTones,riverToneAt,pitchAt};
