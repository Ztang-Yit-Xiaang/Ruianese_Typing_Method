// The visible canvas stays on the page. A failed worker can be replaced by
// the normal renderer without clearing the last frame or replacing the DOM.
importScripts("tones.js?v=jjyu5","estuary.js?v=oars");
const surface=new OffscreenCanvas(1,1);
const context=surface.getContext("2d",{alpha:false});
const draw=createEstuary((w,h)=>new OffscreenCanvas(w,h),Path2D,true);
self.onmessage=({data})=>{
  const [,,,,width,height]=data;
  if(surface.width!==width)surface.width=width;
  if(surface.height!==height)surface.height=height;
  draw(context,...data);
  const bitmap=surface.transferToImageBitmap();
  self.postMessage(bitmap,[bitmap]);
};
