export type Photo = { src: string; alt: string };
const room = <S extends string>(slug: S, name: string, price: number, description: string, views: Record<string, string>, amenities: string[] = []) => ({
  slug, name, price, description, amenities,
  photos: Object.entries(views).map(([file, view]) => ({src: "/images/rooms/"+slug+"/"+slug+"-"+file+".png", alt: name+" room — "+view})),
});
export const rooms = [
  room("standard","Standard",249900,"A comfortable option for your stay in Guntur.",{main:"main view",interior:"interior"}),
  room("executive","Executive",299900,"Explore the Executive room and its different photographed views.",{main:"main view",interior:"interior",beds:"beds",bathroom:"bathroom"},["Bathroom"]),
  room("executive-4x","Executive 4X",399900,"Explore the Executive 4X room, including its photographed seating area.",{main:"main view",interior:"interior",amenities:"room furnishings",bathroom:"bathroom",seating:"seating area"},["Bathroom","Seating area"]),
  room("suite","Suite",499900,"Take a look inside the Suite and out towards its balcony.",{main:"main view",balcony:"balcony"},["Balcony"]),
  room("suite-superior","Suite Superior",699900,"Explore the Suite Superior, from its entrance to its lounge and living area.",{main:"main view",lounge:"lounge",entrance:"entrance",living:"living area",amenities:"room furnishings"},["Lounge","Living area"]),
];
export type Room = typeof rooms[number];
export const hotelPhotos = [
  ["exterior-main","SNR Aurora Hotel main facade"],["exterior-secondary","A second view of the SNR Aurora Hotel facade"],
  ["lobby","SNR Aurora Hotel lobby"],["reception","Reception desk at SNR Aurora Hotel"],["logo","SNR Aurora Hotel signage"],
].map(([file,alt])=>({src:"/images/hotel/hotel-"+file+".png",alt}));
export const money = (paise: number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:paise%100===0?0:2}).format(paise/100);
