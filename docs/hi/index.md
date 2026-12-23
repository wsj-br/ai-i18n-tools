---
layout: home
title: ai-i18n-tools
pageClass: home-onboarding
description: >-
  अपने एकल-भाषा ऐप, वेबसाइट या रिपॉजिटरी डॉक्स को निर्देशित सेटअप, एआई अनुवाद और
  कैश्ड रीरन्स के साथ बहुभाषी बनाएं। JavaScript, TypeScript, Python, .NET, या
  README से शुरू करें।
hero:
  name: ai-i18n-tools
  text: अपने एकल-भाषा प्रोजेक्ट को बहुभाषी बनाएं।
  tagline: >-
    गाइडेड सेटअप और AI अनुवाद के साथ अपने ऐप, वेबसाइट या रिपॉजिटरी डॉक्स में
    भाषाएँ जोड़ें। अपना प्रोवाइडर और मॉडल चुनें, और जैसे-जैसे आपका प्रोजेक्ट
    बढ़ता है, कैश्ड अनुवादों का फिर से इस्तेमाल करें।
  image:
    src: /ai-i18n-tools_logo.svg
    alt: ai-i18n-tools लोगो
  actions:
    - theme: brand
      text: अपना प्रोजेक्ट चुनें
      link: '#start-here'
    - theme: alt
      text: उदाहरण देखें
      link: /hi/examples
---



<a id="start-with-the-project-you-have"></a>
## अपने मौजूदा प्रोजेक्ट के साथ शुरुआत करें

आज एक भाषा है? यहीं से शुरू करें। वह भाषा कोई भी हो सकती है: इसे `sourceLocale` के रूप में सेट करें। इन गाइडों में अंग्रेजी एक सामान्य उदाहरण है। अंतर्राष्ट्रीयकरण (i18n) आपके प्रोजेक्ट को विभिन्न भाषाओं का समर्थन करने के लिए तैयार करता है; ये गाइड आपको सेटअप से लेकर आपके पहले अनुवादित अनुभव तक ले जाती हैं, जिसमें वह README भी शामिल है जो आपकी रिपॉजिटरी GitHub, GitLab या किसी अन्य होस्ट पर पहले से दिखाती है।

<div class="home-paths">
<article class="home-card">

<div class="home-card-logos">
<img src="/icons/brands/typescript.svg" alt="" aria-hidden="true" width="26" height="26" />
<img class="icon-light" src="/icons/brands/react.svg" alt="" aria-hidden="true" width="26" height="26" />
<img class="icon-mono" src="/icons/brands/nextjs.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/nodejs.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/ui/terminal.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="javascript-or-typescript-app"></a>
### JavaScript या TypeScript ऐप

सादे टेक्स्ट वाले बटन, लेबल और मैसेज को बहुभाषी UI में बदलें। अपना रनटाइम सेट करें, अनुवाद करने के लिए टेक्स्ट को चिह्नित करें और भाषा बदलने की सुविधा को कनेक्ट करें। इसमें तैयारी के चरण के लिए कोडिंग-एजेंट प्रॉम्प्ट शामिल हैं।

React · Next.js · Node.js · CLI

[एक JS/TS ऐप में i18n जोड़ें](/hi/guide/add-i18n-to-js)

</article>
<article class="home-card">

<div class="home-card-logos">
<img src="/icons/brands/python.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/streamlit.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/fastapi.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/flask.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/ui/terminal.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="python-app"></a>
### Python ऐप

उपयोगकर्ता के सामने दिखने वाले टेक्स्ट को रैप करें और जेनरेटेड हेल्पर के साथ अनुवादित संदेशों को लोड करें। क्या आप पहले से Django या GNU gettext का उपयोग कर रहे हैं? अपनी gettext कॉल्स को बनाए रखें और टूल को `.po` फ़ाइलों को भरने दें। अनुवाद CLI को बिना किसी अलग Node.js इंस्टॉलेशन के एक स्टैंडअलोन निष्पादन योग्य से चलाएँ।

Streamlit · FastAPI · Flask · Django · CLI

[एक Python ऐप में i18n जोड़ें](/hi/guide/add-i18n-to-python) · [एक Django / Python gettext ऐप में i18n जोड़ें](/hi/guide/add-i18n-to-django-gettext)

</article>
<article class="home-card">

<div class="home-card-logos">
<img src="/icons/ui/terminal.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="net-app"></a>
### .NET एप्लिकेशन

C# और XAML टेक्स्ट को रैप करें और एम्बेडेड JSON से अनुवाद लोड करें, या `ResourceManager` रखें और `.resx` सैटेलाइट लिखें। एक ड्राई-रन कमांड इंटरपोलेशन को `T()` कॉल्स में बदल देता है और आपके बदलने के लिए `Resources.LoginButton` जैसी नामित संसाधन कुंजियों को सूचीबद्ध करता है।

Avalonia · WPF · MAUI · ASP.NET · Blazor

[.NET ऐप में i18n जोड़ें](/hi/guide/add-i18n-to-dotnet) · [.NET ResourceManager ऐप में i18n जोड़ें](/hi/guide/add-i18n-to-dotnet-resourcemanager)

</article>
<article class="home-card">

<div class="home-card-logos">
<img src="/icons/brands/vitepress.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/astro.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/docusaurus.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="website-or-documentation"></a>
### वेबसाइट या दस्तावेज़

स्थानीयकृत पृष्ठों को प्रकाशित करें और उन्हें अपनी साइट के भाषा राउट्स से कनेक्ट करें। नेविगेशन, थीम लेबल और भाषा मेनू के लिए फ़्रेमवर्क-विशिष्ट चरणों का पालन करें।

VitePress · Starlight · Docusaurus · Astro

[एक वेबसाइट या डॉक्स साइट में i18n जोड़ें](/hi/guide/add-i18n-to-website)

</article>
<article class="home-card">

<div class="home-card-logos">
<img class="icon-mono" src="/icons/brands/github.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/gitlab.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/bitbucket.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="repository-readme-and-docs"></a>
### रिपॉजिटरी README और दस्तावेज़

`README.md` और अन्य मार्कडाउन फ़ाइलों का प्रति भाषा एक फ़ाइल में अनुवाद करें, उनके बीच लिंक की एक पंक्ति के साथ। इसे अपने ऐप की UI स्ट्रिंग के साथ जोड़ें, या README का अकेले अनुवाद करें।

GitHub · GitLab · Bitbucket

[अपने README और Markdown डॉक्स में i18n जोड़ें](/hi/guide/add-i18n-to-readme)

</article>
</div>

निश्चित नहीं हैं कि कौन सा तरीका सही है? [अपने प्रोजेक्ट में i18n जोड़ें](/hi/guide/add-i18n-to-your-project) हर वॉकथ्रू को सूचीबद्ध करता है। [देखें कि ai-i18n-tools क्या करता है](/hi/guide/what-is-ai-i18n-tools) यह जानने के लिए कि पाइपलाइनें कैसे एक साथ फिट होती हैं।

<a id="from-setup-to-your-first-new-language"></a>
## सेटअप से लेकर आपकी पहली नई भाषा तक

<div class="home-steps">

1. **अपने प्रोजेक्ट को तैयार करें।** अपनी भाषाएँ, एक अनुवाद प्रदाता और आज़माने के लिए मॉडल चुनें। ऐप्स के लिए, यूज़र-फ़ेसिंग टेक्स्ट को चिह्नित करें और अनुवाद रनटाइम सेट करें। साइटों के लिए, अपने फ़्रेमवर्क की भाषा रूटिंग को सक्षम करें। गाइड में कोडिंग-एजेंट प्रॉम्प्ट शामिल हैं जहाँ स्रोत में बदलाव की आवश्यकता है।
2. **उन फ़ाइलों में अनुवाद करें जिनका आप उपयोग कर सकते हैं।** एक बार सेटअप तैयार हो जाने पर, `sync` चलाएँ। यह समर्थित ऐप स्ट्रिंग निकालता है, आपके द्वारा सक्षम की गई सामग्री का अनुवाद करता है और लोकले फ़ाइलें या स्थानीयकृत पेज लिखता है।
3. **लोड करें, जाँचें और जारी रखें।** आउटपुट को अपने ऐप या साइट से कनेक्ट करें, भाषा बदलने की सुविधा को कनेक्ट करें और एक लक्ष्य भाषा की जाँच करें। नए या बदले हुए टेक्स्ट का अनुवाद करने के लिए स्रोत में बदलाव के बाद फिर से चलाएँ।

</div>

आप रनटाइम और रूटिंग सेटअप को मैन्युअल रूप से या कोडिंग एजेंट के साथ संभालते हैं। CLI निष्कर्षण, अनुवाद, सत्यापन और फ़ाइल जनरेशन को संभालता है—स्वचालित स्रोत पुनर्लेखन या भाषा-स्विचर इंस्टॉलेशन को नहीं। [पूर्ण त्वरित शुरुआत का पालन करें](/hi/guide/quick-start)।

<a id="your-source-text-ready-for-more-languages"></a>
## आपका सोर्स टेक्स्ट. और भाषाओं के लिए तैयार.

यह JS/TS का उदाहरण, रनटाइम सेटअप और अनुवाद के बाद परिणाम का स्वरूप दिखाता है। सोर्स स्ट्रिंग को मार्क करने से उसे खोजा जा सकता है; हर जेनरेट की गई लोकेल फ़ाइल उस वाक्य को उसके अनुवाद से मैप करती है।

::: code-group

```js [Prepared source]
t("Save changes");
```

```json [Generated de.json]
{
  "Save changes": "Änderungen speichern"
}
```

```json [Generated pt-BR.json]
{
  "Save changes": "Salvar alterações"
}
```

```json [Generated zh-Hans.json]
{
  "Save changes": "保存更改"
}
```

:::

स्रोत वाक्य आपके कोड में पठनीय रहता है। आपका ऐप रनटाइम पर जेनरेटेड लोकले फ़ाइलों को लोड करता है। पूरी वायरिंग देखना चाहते हैं? [कार्यशील Next.js उदाहरण देखें](/hi/examples#nextjs-app)। वेबसाइटें एक अलग रास्ता अपनाती हैं: हर पैराग्राफ को रैप करने के बजाय [स्थानीयकृत पृष्ठ जेनरेट करें](/hi/guide/add-i18n-to-website)।

<a id="built-for-the-next-update-too"></a>
## अगले अपडेट के लिए भी बनाया गया

<div class="home-features">
<article class="home-card">

<div class="home-card-logos">
<img src="/icons/brands/openai.svg" alt="" aria-hidden="true" width="26" height="26" />
<img class="icon-mono" src="/icons/brands/anthropic.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/openrouter.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/gemini.svg" alt="" aria-hidden="true" width="26" height="26" />
<img class="icon-mono" src="/icons/brands/ollama.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="choose-your-provider-and-models"></a>
### अपना प्रोवाइडर और मॉडल चुनें

OpenAI, Anthropic, OpenRouter, Gemini, लोकल Ollama, या नौ अन्य बिल्ट-इन विकल्पों जैसे समर्थित प्रोवाइडर्स का उपयोग करें। आप किसी भी OpenAI-संगत प्रोवाइडर का भी उपयोग कर सकते हैं। अनुवाद की गुणवत्ता मॉडल सूची (`translationModels`, साथ ही प्रति-लोकेल ओवरराइड) का पालन करती है। `suggest-models`, और डैशबोर्ड **मॉडल्स** के तहत वही रैंकिंग, प्रकाशित अनुवाद बेंचमार्क से उस सूची का निर्माण करती है।

[LLM प्रोवाइडर्स](/hi/guide/providers-and-models) · [AI मॉडल्स](/hi/guide/ai-models)

</article>
<article class="home-card">

<div class="home-card-icon">
<img src="/icons/ui/refresh-cw.svg" alt="" aria-hidden="true" width="22" height="22" />
</div>

<a id="reuse-work-already-done"></a>
### पहले से किए गए काम का दोबारा इस्तेमाल करें

कैश किए गए अनुवादों से पुनरावृत्ति नए या बदले हुए टेक्स्ट पर ध्यान केंद्रित कर पाती है, बजाय इसके कि सब कुछ फिर से अनुवाद किया जाए।

[इसे अनुवादित रखें](/hi/guide/quick-start#keep-it-translated)

</article>
<article class="home-card">

<div class="home-card-icon">
<img src="/icons/ui/layout-dashboard.svg" alt="" aria-hidden="true" width="22" height="22" />
</div>

<a id="review-ai-output-locally"></a>
### AI आउटपुट की स्थानीय रूप से समीक्षा करें

अनुवाद डैशबोर्ड में अनुवादों का निरीक्षण करें, शब्दों को सही करें और शब्दावली का प्रबंधन करें।

[डैशबोर्ड देखें](/hi/guide/translation-dashboard/)

</article>
<article class="home-card">

<div class="home-card-icon">
<img src="/icons/ui/layers.svg" alt="" aria-hidden="true" width="22" height="22" />
</div>

<a id="keep-app-and-content-together"></a>
### ऐप और कंटेंट को एक साथ रखें

एक कॉन्फ़िग से ऐप संदेशों, दस्तावेज़ों, नेस्टेड लोकले JSON और SVG टेक्स्ट लेबल का अनुवाद करें। केवल वही सक्षम करें जिसकी आपको आवश्यकता है।

[पाइपलाइनों को मिलाना](/hi/guide/combining-pipelines)

</article>
<article class="home-card">

<div class="home-card-icon">
<img src="/icons/ui/file-text.svg" alt="" aria-hidden="true" width="22" height="22" />
</div>

<a id="translate-the-readme-with-the-app"></a>
### ऐप के साथ README का अनुवाद करें

एक `sync` UI स्ट्रिंग और रिपॉजिटरी मार्कडाउन को कवर करता है, और README में एक भाषा पंक्ति लिखता है।

[अपने README और Markdown डॉक्स में i18n जोड़ें](/hi/guide/add-i18n-to-readme)

</article>
</div>

<a id="see-a-working-project-first"></a>
## पहले एक वर्किंग प्रोजेक्ट देखें

इन उदाहरणों में कॉन्फ़िगरेशन और कमिट की गई अनुवादित फ़ाइलें शामिल हैं। आउटपुट को बिना किसी API कुंजी के एक्सप्लोर करें; अनुवाद को फिर से चलाने के लिए एक कॉन्फ़िगर किए गए प्रदाता और आमतौर पर एक कुंजी की आवश्यकता होती है। लोकल ओलामा को किसी API कुंजी की आवश्यकता नहीं है।

<div class="home-examples">
<article class="home-card">

<div class="home-card-logos">
<img class="icon-mono" src="/icons/brands/nextjs.svg" alt="" aria-hidden="true" width="26" height="26" />
<img class="icon-light" src="/icons/brands/react.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="a-multilingual-app"></a>
### एक बहुभाषी ऐप

एक कार्यरत Next.js प्रोजेक्ट में रिएक्ट कंपोनेंट्स, रनटाइम वायरिंग, बहुवचन और भाषा स्विचिंग देखें।

[Next.js उदाहरण देखें](/hi/examples#nextjs-app)

</article>
<article class="home-card">

<div class="home-card-logos">
<img src="/icons/brands/python.svg" alt="" aria-hidden="true" width="26" height="26" />
<img src="/icons/brands/streamlit.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="python-in-practice"></a>
### व्यवहार में Python

देखें कि एक स्ट्रीमलिट ऐप अपने संदेशों को कैसे रैप करता है और ऐप में जावास्क्रिप्ट रनटाइम जोड़े बिना अनुवादित JSON का उपयोग करता है।

[Streamlit उदाहरण देखें](/hi/examples#python-streamlit)

</article>
<article class="home-card">

<div class="home-card-logos">
<img src="/icons/brands/vitepress.svg" alt="" aria-hidden="true" width="26" height="26" />
</div>

<a id="docs-in-more-languages"></a>
### और भाषाओं में दस्तावेज़

स्थानीयकृत नेविगेशन और थीम लेबल के साथ अनुवादित VitePress पृष्ठ देखें।

[VitePress उदाहरण देखें](/hi/examples#vitepress-docs)

</article>
</div>

[सभी चलाने योग्य उदाहरण ब्राउज़ करें](/hi/examples), जिनमें Astro, Docusaurus, Nextra, Fumadocs, सादा HTML, .NET, और Intlayer शामिल हैं।

<a id="already-have-i18n-keep-what-works"></a>
## पहले से i18n है? जो काम करता है उसे बनाए रखें.

आपको फिर से शुरू करने की आवश्यकता नहीं है।

<div class="home-existing">
<article class="home-card">

<div class="home-card-icon">
<img src="/icons/ui/code.svg" alt="" aria-hidden="true" width="22" height="22" />
</div>

<a id="source-string-calls"></a>
### सोर्स-स्ट्रिंग कॉल्स

प्रोजेक्ट में पहले से मौजूद `t()` और gettext कॉल को बनाए रखें।

[JS/TS UI स्ट्रिंग्स](/hi/guide/ui-strings/) · [Python और gettext](/hi/guide/ui-strings/python) · [.NET](/hi/guide/ui-strings/dotnet) · [ResourceManager](/hi/guide/add-i18n-to-dotnet-resourcemanager)

</article>
<article class="home-card">

<div class="home-card-icon">
<img src="/icons/ui/braces.svg" alt="" aria-hidden="true" width="22" height="22" />
</div>

<a id="json-bundles"></a>
### JSON बंडल्स

नेस्टेड लोकैल फ़ाइलों का अनुवाद करें, जिसमें i18next नेमस्पेस शामिल हैं। साइट नेविगेशन और थीम कैटलॉग [दस्तावेज़ अनुवाद](/hi/guide/add-i18n-to-website#what-gets-translated) से संबंधित हैं, इस पाथ से नहीं।

[JSON बंडलों का अनुवाद करें](/hi/guide/json)

</article>
<article class="home-card">

<div class="home-card-icon">
<img src="/icons/ui/languages.svg" alt="" aria-hidden="true" width="22" height="22" />
</div>

<a id="intlayer-dictionaries"></a>
### Intlayer डिक्शनरी

Intlayer को बनाए रखें और छूटे हुए अनुवाद भरें, या ऐप को सोर्स-स्ट्रिंग कॉल पर ले जाएँ।

[जगह पर ही अनुवाद करें](/hi/guide/translating-intlayer) · [सोर्स-स्ट्रिंग कॉल पर माइग्रेट करें](/hi/guide/migrating-from-intlayer)

</article>
</div>

क्या आपके पास डायग्राम भी हैं? अपने ऐप या दस्तावेज़ों के साथ [SVG टेक्स्ट लेबल का अनुवाद करें](/hi/guide/svg-translation/)।

<a id="ready-to-add-your-first-language"></a>
## क्या आप अपनी पहली भाषा जोड़ने के लिए तैयार हैं?

<div class="home-cta">

पूर्ण वॉकथ्रू के लिए [अपना प्रोजेक्ट चुनें](#start-with-the-project-you-have), या इंस्टॉलेशन और कॉन्फ़िगरेशन के लिए [क्विक स्टार्ट खोलें](/hi/guide/quick-start)।

Node.js प्रोजेक्ट के लिए [npm पैकेज](/hi/guide/installation) इंस्टॉल करें।

<a id="python-no-nodejs"></a>

Python के लिए, [स्टैंडअलोन एक्ज़ीक्यूटेबल डाउनलोड करें](/hi/guide/installation#standalone-executables)—किसी अलग Node.js इंस्टॉलेशन की आवश्यकता नहीं है।

<div class="home-badges">

[![npm version](https://img.shields.io/npm/v/ai-i18n-tools.svg)](https://www.npmjs.com/package/ai-i18n-tools) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/wsj-br/ai-i18n-tools/blob/main/LICENSE)

[![Linux x64](https://img.shields.io/badge/Linux-x64-FCC624?logo=linux&logoColor=black)](https://github.com/wsj-br/ai-i18n-tools/releases) [![Linux arm64](https://img.shields.io/badge/Linux-arm64-FCC624?logo=linux&logoColor=black)](https://github.com/wsj-br/ai-i18n-tools/releases) [![macOS arm64](https://img.shields.io/badge/macOS-arm64-000000?logo=apple&logoColor=white)](https://github.com/wsj-br/ai-i18n-tools/releases) [![macOS x64](https://img.shields.io/badge/macOS-x64-000000?logo=apple&logoColor=white)](https://github.com/wsj-br/ai-i18n-tools/releases) [![Windows x64](https://img.shields.io/badge/Windows-x64-0078D6?logo=windows&logoColor=white)](https://github.com/wsj-br/ai-i18n-tools/releases)

</div>

</div>

<a id="go-deeper-when-you-need-to"></a>
## जब ज़रूरत हो तब और गहराई में जाएँ

[इंटीग्रेशन](/hi/guide/integrations/) · [LLM प्रोवाइडर्स](/hi/guide/providers-and-models) · [AI मॉडल्स](/hi/guide/ai-models) · [कॉन्फ़िगरेशन](/hi/reference/configuration) · [CLI संदर्भ](/hi/reference/cli-commands/)

<br/>

<br/>

::: info इस साइट के बारे में
गैर-अंग्रेजी इंटरफ़ेस और दस्तावेज़ों का अनुवाद ai-i18n-tools के साथ किया गया था। AI अनुवादों में त्रुटियाँ हो सकती हैं।

सभी उत्पाद नाम, लोगो और ट्रेडमार्क उनके संबंधित स्वामियों की संपत्ति हैं। आइकन और नामों का उपयोग केवल पहचान के उद्देश्य से किया जाता है। यह प्रोजेक्ट उन ब्रांडों से संबद्ध या उनके द्वारा समर्थित नहीं है।
:::
