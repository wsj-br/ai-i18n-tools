<a id="cli-reference"></a>
# सीएलआई संदर्भ

किसी कमांड पर हर फ़्लैग के लिए `ai-i18n-tools <command> --help` चलाएँ। नीचे दिए गए समूह पृष्ठ संदर्भ, मुख्य विकल्प और विषय गाइड के लिंक जोड़ते हैं।

मानव-केंद्रित CLI आउटपुट कमांड, स्कोप और ड्राई-रन मोड के लिए एक रन हेडर के साथ शुरू होता है। इसके बाद प्रत्येक चरण स्थिति, गतिविधि, सार्थक गणना और बीता हुआ समय रिपोर्ट करता है, उदाहरण के लिए `Up to date  Docs: README — 9 of 9 targets checked · 00:01` या `Done  Docs: Website — 18 processed, 702 up to date · 00:07`। सफलता के लिए संयमित हरे रंग का, चेतावनियों और रुकावट के लिए पीले रंग का, और त्रुटियों के लिए लाल रंग का उपयोग किया जाता है; शब्दों का अर्थ रंग के बिना भी स्पष्ट रहता है। अनुवाद रन TTY पर एक कॉम्पैक्ट लाइव क्षेत्र बनाए रखते हैं। लाइव चरण पंक्ति एक ब्रेल स्पिनर के साथ शुरू होती है जब वह चरण चल रहा होता है, और CI, पाइप्स, `--progress=plain` और `--write-logs` के लिए एक पूर्ण सादा ट्रांसक्रिप्ट रखा जाता है। मशीन-पठनीय पेलोड जैसे कि `--json`, वर्ज़न आउटपुट और कंप्लीशन स्क्रिप्ट अपरिवर्तित रहते हैं।

<a id="command-overview"></a>
## कमांड अवलोकन

<a id="getting-startedsetup"></a>
### [प्रारंभ करना](setup)

| कमांड | सारांश |
|---------|---------|
| [`version`](setup#version) | सीएलआई संस्करण और बिल्ड टाइमस्टैम्प प्रिंट करें। |
| [`upgrade`](setup#upgrade) | चल रही इंस्टॉलेशन को नवीनतम प्रकाशित संस्करण में अपग्रेड करें। |
| [`init`](setup#init) | एक स्टार्टर कॉन्फ़िग लिखें; `-t` एक स्कैफ़ोल्ड टेम्पलेट का चयन करता है। |
| [`doctor`](setup#doctor) | जाँचें कि कॉन्फ़िगरेशन, पाथ, प्रोवाइडर और परिवेश अनुवाद के लिए तैयार हैं। |
| [`help`](setup#help) | किसी उप-कमांड के लिए सहायता प्रदर्शित करें। |
| [`completions`](setup#completions) | शेल कंप्लीशन स्क्रिप्ट को प्रिंट, इंस्टॉल या रिफ्रेश करें। |

<a id="models--languagesmodels"></a>
### [मॉडल और भाषाएँ](models)

| कमांड | सारांश |
|---------|---------|
| [`check-models`](models#check-models) | सक्रिय प्रदाता के विरुद्ध कॉन्फ़िगर किए गए मॉडल आईडी को मान्य करें। |
| [`list-models`](models#list-models) | सक्रिय प्रदाता द्वारा विज्ञापित मॉडल सूचीबद्ध करें। |
| [`suggest-models`](models#suggest-models) | अनुवाद गुणवत्ता या मूल्य के आधार पर चैट मॉडल को रैंक करें और वैकल्पिक रूप से `translationModels` लिखें। |
| [`bench-models`](models#bench-models) | एक नमूना अनुवाद पर कॉन्फ़िगर किए गए मॉडल का बेंचमार्क करें। |
| [`list-languages`](models#list-languages) | बंडल किए गए यूआई भाषाओं के कैटलॉग को सूचीबद्ध करें। |

<a id="ui-stringsui-strings"></a>
### [यूआई स्ट्रिंग्स](ui-strings)

| कमांड | सारांश |
|---------|---------|
| [`extract`](ui-strings#extract) | स्रोत शाब्दिक और एचटीएमएल मार्कर से `strings.json` अपडेट करें। |
| [`mark-html`](ui-strings#mark-html) | एचटीएमएल फ़ाइलों में `data-i18n*` मार्कर डालें। |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | Intlayer `.content.ts` शब्दकोश आयात करें और सरल `useIntlayer` / `getIntlayer` साइटों को `t()` में पुनर्लेखित करें। |
| [`translate-intlayer`](ui-strings#translate-intlayer) | इंटलेयर `.content.ts` डिक्शनरी में गुम/पुरानी लोकैल लीव्स का यथास्थान अनुवाद करें। |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | कॉन्फ़िग लोकेल से `ui-languages.json` लिखें। |
| [`translate-ui`](ui-strings#translate-ui) | यूआई स्ट्रिंग्स का अनुवाद करें (`strings.json` → लोकेल जेएसओएन)। |
| [`sync-ui`](ui-strings#sync-ui) | यूआई स्ट्रिंग्स निकालें, फिर अनुवाद करें। |
| [`proofread-ui`](ui-strings#proofread-ui) | स्रोत-लोकेल यूआई स्ट्रिंग्स निकालें, फिर एलएलएम-समीक्षा करें। |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | `strings.json` को एक्सएलआईएफएफ 2.0 में निर्यात करें। |

<a id="documentsdocuments"></a>
### [दस्तावेज़](documents)

| कमांड | सारांश |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | मार्कडाउन, एमडीएक्स, `.astro` और फ़्रेमवर्क कैटलॉग का अनुवाद करें। |
| [`write-heading-ids`](documents#write-heading-ids) | एटीएक्स शीर्षकों से पहले एचटीएमएल एंकर लाइनें डालें। |
| [`check-markdown`](documents#check-markdown) | सीमांकक और जोर के मुद्दों के लिए मार्कडाउन/एमडीएक्स को स्कैन करें। |

<a id="json--svgcontent"></a>
### [JSON और SVG](content)

| कमांड | सारांश |
|---------|---------|
| [`translate-json`](content#translate-json) | `json[]` कॉन्फ़िग ब्लॉक के अनुसार नेस्टेड JSON का अनुवाद करें। |
| [`translate-svg`](content#translate-svg) | `config.svg` में कॉन्फ़िगर की गई एसवीजी फ़ाइलों का अनुवाद करें। |

<a id="workflows--reportingworkflows"></a>
### [वर्कफ़्लो और रिपोर्टिंग](workflows)

| कमांड | सारांश |
|---------|---------|
| [`sync`](workflows#sync) | एक पाइपलाइन में एक्सट्रैक्ट + यूआई + एसवीजी + डॉक्स + JSON चलाएँ। |
| [`status`](workflows#status) | यूआई, दस्तावेज़ और JSON अनुवाद कवरेज प्रिंट करें। |
| [`statistics`](workflows#statistics) | कैश और `strings.json` आँकड़े प्रिंट करें। |
| [`usage`](workflows#usage) | रिकॉर्ड किए गए मॉडल API-कॉल टोकन और लागत प्रिंट करें। |

<a id="cache-maintenancemaintenance"></a>
### [कैश रखरखाव](maintenance)

| कमांड | सारांश |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | बासी/अनाथ/अनकॉन्फ़िगर-स्थानिक कैश पंक्तियों को हटाएँ और मार्कडाउन समस्याओं को फिर से भरें। |
| [`clean-temp`](maintenance#clean-temp) | `*.log`, `*.tmp` और कैश बैकअप ढूँढें और हटाएँ। |
| [`purge-locale`](maintenance#purge-locale) | लोकले(ओं) के लिए कैश रो और जनरेट किए गए आर्टिफैक्ट हटाएँ। |

<a id="dashboard--glossarytools"></a>
### [डैशबोर्ड और शब्दावली](tools)

| कमांड | सारांश |
|---------|---------|
| [`dashboard`](tools#dashboard) (`dash`) | अनुवाद डैशबोर्ड वेब UI लॉन्च करें। |
| [`glossary-generate`](tools#glossary-generate) | एक खाली `glossary-user.csv` टेम्पलेट लिखें। |
| [`glossary-review`](tools#glossary-review) | लॉक की गई UI-label चेतावनियों की समीक्षा करें, उन्हें स्वीकार करें, सही करें और वैकल्पिक रूप से मॉडल-चेक करें। |

<a id="synopsis"></a>
## सारांश

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### रूट और वैश्विक विकल्प

| विकल्प                       | दायरा         | विवरण                                                                               |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | रूट प्रोग्राम  | आउटपुट संस्करण संख्या और बिल्ड टाइमस्टैम्प (`version` सबकमांड के समान जानकारी)। |
| `-h` / `--help`              | रूट प्रोग्राम  | रूट प्रोग्राम या सबकमांड के लिए कमांड नाम के साथ उपयोग किए जाने पर सहायता प्रदर्शित करें।      |
| `-c` / `--config <path>`     | हर कमांड | कॉन्फ़िग फ़ाइल पाथ (डिफ़ॉल्ट: `ai-i18n-tools.config.json`)।                                  |
| `-v` / `--verbose`           | हर कमांड | वर्बोस लॉगिंग।                                                                          |
| `-P` / `--provider <name>`   | हर कमांड | इस रन के लिए सक्रिय LLM प्रदाता; कॉन्फ़िग `provider` कुंजी को ओवरराइड करता है। `providers` के तहत कॉन्फ़िगर किया जाना चाहिए। |
| `-L` / `--ui-lang <code>` | हर कमांड | टूल के अपने UI (CLI सहायता, लॉग/सारांश, डैशबोर्ड) के लिए भाषा; उच्चतम-प्राथमिकता वाला स्रोत। विकल्प सहायता भेजे गए कोडों को सूचीबद्ध करती है। `<code>` को छोड़ने पर वह सूची प्रिंट करता है और बाहर निकलता है। [टूल UI भाषा](/hi/guide/tool-ui-language) देखें। |
| `-w` / `--write-logs [path]` | चयनित कमांड | कंसोल आउटपुट को एक `.log` फ़ाइल में टी (tee) करें (डिफ़ॉल्ट पथ: रूट `cacheDir` के अंतर्गत)। केवल `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync-ui`, `sync`, और `cleanup` के लिए वायर्ड। TTY पर, लॉग अभी भी लाइव रीड्रॉ फ़्रेम के बजाय पूर्ण सादा ट्रांसक्रिप्ट रिकॉर्ड करता है। कैप्चर की गई पंक्तियाँ ANSI स्टाइलिंग के बिना संग्रहीत की जाती हैं।                |
| `--progress <mode>`          | अनुवाद कमांड | प्रगति प्रदर्शन: `auto`, `tty`, या `plain` (डिफ़ॉल्ट: `auto`)। `auto` कोलैप्सिंग TTY डिस्प्ले का उपयोग तब करता है जब stdout एक टर्मिनल हो और `CI` सेट न हो; अन्यथा यह लाइन-दर-लाइन लॉग रखता है। `tty` तब `plain` पर वापस आ जाता है जब stdout एक TTY नहीं होता है। यह `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync`, और `cleanup` पर लागू होता है। TTY पर, प्रत्येक चरण इन-प्लेस अपडेट होता है और एक स्थायी परिणाम लाइन छोड़ता है। सादा आउटपुट प्रारंभ और समाप्ति को अलग घटनाओं के रूप में दिखा सकता है और TTY रन के समान ही ट्रांसक्रिप्ट विवरण रखता है, जिसमें पुनः प्रयास के कारण, पथ और समय शामिल हैं। |
| `--debug-failed`             | अनुवाद कमांड | प्रत्येक छोड़ी गई अनुवाद-जाँच (गलत स्क्रिप्ट, पार्स, या गुणवत्ता) के लिए रूट `cacheDir` के तहत `FAILED-TRANSLATION` लॉग लिखें, जिसमें फ़ॉलबैक भी शामिल हैं — न केवल तब जब हर मॉडल विफल हो जाता है। प्रदाता एपीआई / खाली-बॉडी त्रुटियाँ कंसोल पर प्रिंट होती हैं (प्रति मॉडल और त्रुटि संदेश एक बार) और वे फ़ाइलें नहीं लिखती हैं। `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync`, और `cleanup` पर लागू होता है। |

<a id="per-command-help"></a>
### प्रति-कमांड सहायता

| उपयोग                            | विवरण                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | उस कमांड के लिए सभी विकल्प।      |
| `ai-i18n-tools help <command>`   | `<command> --help` के समान आउटपुट। |

<a id="target-locales--l----locale"></a>
### लक्ष्य स्थानीय (`-l` / `--locale`)

| कमांड                                                                                | व्यवहार                                                                                                                                              |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync`, `sync-ui`, `export-ui-xliff` | `-l` / `--locale <codes>` — अल्पविराम से अलग किए गए लक्ष्य BCP-47 कोड (जैसे `de,fr,pt-BR`)। जब छोड़ा जाता है, तो डिफ़ॉल्ट कॉन्फ़िग से आते हैं (`json[]` ब्लॉक प्रति-ब्लॉक `targetLocales` भी सेट कर सकते हैं; UI चरण `targetLocales` माइनस `sourceLocale` का उपयोग करते हैं)। |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — समीक्षा करने के लिए एकल स्रोत स्थानीय (डिफ़ॉल्ट: कॉन्फ़िग `sourceLocale`)।                                                            |
