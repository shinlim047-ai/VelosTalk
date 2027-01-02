//velostalk/lib/translate.ts
export async function translateText(
  text: string,
  targetLang: string
): Promise<string> {
  const key = process.env.EXPO_PUBLIC_DEEPL_KEY;
  if (!key) throw new Error('Missing EXPO_PUBLIC_DEEPL_KEY');

  const target = targetLang === 'zh-Hans' ? 'ZH-HANS' : 'EN-US';

  // free keys end in ":fx" and use a different address from paid keys
  const host = key.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';

  const res = await fetch(`https://${host}/v2/translate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `DeepL-Auth-Key ${key}`,
    },
    body: JSON.stringify({
      text: [text],
      target_lang: target,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`DeepL failed: ${res.status} ${body}`);
  }

  const json = await res.json();
  return json.translations[0].text;
}