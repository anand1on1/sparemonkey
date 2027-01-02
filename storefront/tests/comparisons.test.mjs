import {test} from "node:test";
import assert from "node:assert/strict";
import {sanitize} from "../server.mjs";
import {searchPage} from "../storefront-shell.mjs";

test("number comparisons without stock display warnings, safe links and no internal data",()=>{
  const row={from:"Example",number:"0012",b:"Example <two>",pn:"A/01&B",check:true,note:"SECRET",supplier:"SECRET"};
  const result=sanitize("",{list:[],comparisons:[null,row,{b:"bad"}]});
  assert.equal(result.comparisons.length,1);
  assert.doesNotMatch(JSON.stringify(result),/SECRET/);
  const page=searchPage({q:"0012"},result);
  assert.match(page,/Example 0012 ↔ Example &lt;two&gt;/);
  assert.match(page,/A%2F01%26B/);
  assert.match(page,/Extra check needed/);
  assert.doesNotMatch(page,/No matching parts|<two>/);
  const item=sanitize("one",{item:{id:"B~0012",b:"B",pn:"0012",name:"filter",links:[row]}}).item;
  assert.deepEqual(item.links,[{pn:"A/01&B",b:"Example <two>",check:true}]);
});
