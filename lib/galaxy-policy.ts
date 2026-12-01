// Aggregation is a view, never a replacement for stored bookmarks.
export const galaxyPolicy = Object.freeze({libraryMinimum:200,topicMinimum:50,overviewZoomFactor:1.8});
export function qualifiesForGalaxy(total:number,topicSize:number){
 return total>=galaxyPolicy.libraryMinimum&&topicSize>=galaxyPolicy.topicMinimum;
}
