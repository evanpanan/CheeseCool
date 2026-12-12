import {buildNetwork} from './knowledge-network';
self.onmessage=({data})=>self.postMessage(buildNetwork(data.bookmarks,data.edges));
