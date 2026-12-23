import { AutoTokenizer, env } from "@huggingface/transformers";
import { LOCAL_COMPLETION_CACHE, LOCAL_COMPLETION_MODELS, type LocalModel } from "../../src/runtime/localCompletionProtocol";
env.cacheKey = LOCAL_COMPLETION_CACHE;
env.useBrowserCache = true;
env.useFSCache = false;
export async function probe(model: LocalModel, samples: string[]) {
  const spec = LOCAL_COMPLETION_MODELS[model];
  const tokenizer = await AutoTokenizer.from_pretrained(spec.id, { revision: spec.revision });
  return samples.map(text => {
    const ids = tokenizer.encode(text, { add_special_tokens: false });
    return { ids, decoded: tokenizer.decode(ids, { skip_special_tokens: false }) };
  });
}
