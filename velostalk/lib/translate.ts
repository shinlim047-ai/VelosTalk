//velostalk/lib/translate.ts
export async function translateText(
  text: string,
  targetLang: string
): Promise<string> {
  const key = process.env.EXPO_PUBLIC_DEEPL_KEY;
  if (!key) throw new Error('Missing EXPO_PUBLIC_DEEPL_KEY');

  // DeepL uses uppercase region codes: EN, ZH
  const target = targetLang === 'zh-Hans' ? 'ZH' : 'EN';

  const res = await fetch('https://api-free.deepl.com/v2/translate', {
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