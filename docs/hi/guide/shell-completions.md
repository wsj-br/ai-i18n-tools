<a id="shell-completions"></a>
# शेल कंप्लीशन

टैब कंप्लीशन `ai-i18n-tools` कमांड, फ्लैग और सामान्य मानों जैसे कि लोकेल, प्रोवाइडर और टेम्पलेट का सुझाव देता है। स्क्रिप्ट स्थिर होती हैं: एक बार इंस्टॉल हो जाने के बाद, टैब शेल के भीतर ही रहता है और CLI को शुरू नहीं करता है।

`ai-i18n-tools` को `PATH` पर होना चाहिए। कंप्लीशन `npx ai-i18n-tools` या `pnpm dlx ai-i18n-tools` से तब तक नहीं जुड़ते जब तक आप कोई मेल खाता शेल फ़ंक्शन परिभाषित नहीं करते।

पहला इंस्टॉलेशन ऑप्ट-इन है। बाद के अपग्रेड पहले से इंस्टॉल की गई कंप्लीशन फ़ाइलों को स्वचालित रूप से फिर से लिखते हैं। देखें [Refresh after an upgrade](#refresh-after-an-upgrade)।

<a id="supported-shells"></a>
## समर्थित शेल

| शेल | प्रोग्रामेबल कंप्लीशन |
| --- | --- |
| bash 4+ | हाँ। लेज़ी लोडिंग के लिए `bash-completion` पैकेज इंस्टॉल करें। |
| zsh | हाँ। `compinit` की आवश्यकता है। |
| fish | हाँ। |
| tcsh | हाँ। स्पेस वाले सुझाव अविश्वसनीय होते हैं। |
| ksh93 / ksh93u+m | हाँ, जब शेल `complete` / `compgen` प्रदान करता है। |
| PowerShell | हाँ। |

POSIX `sh` और dash में कोई टैब कंप्लीशन नहीं होता है। mksh, pdksh, ksh88, और csh केवल फ़ाइल और कमांड नामों को पूरा करते हैं। जब आप कमांड कंप्लीशन चाहते हैं तो bash, zsh, या fish का उपयोग करें।

`source <(ai-i18n-tools completions zsh)` को स्टार्टअप फ़ाइल में न रखें। यह हर नए टर्मिनल पर CLI को शुरू कर देता है। स्क्रिप्ट को एक बार किसी फ़ाइल में लिखें।

<a id="install"></a>
## इंस्टॉल करें

स्क्रिप्ट प्रिंट करें:

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion`, `completions` का एक उपनाम (alias) है।

वर्तमान शेल की फ़ाइल को उपयोगकर्ता कंप्लीशन डायरेक्टरी में लिखें:

```bash
ai-i18n-tools completions install
```

किसी अलग शेल को इंस्टॉल करने के लिए शेल का नाम पास करें: `ai-i18n-tools completions install zsh`।

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

शेल को रीलोड करें, या `source ~/.local/share/bash-completion/completions/ai-i18n-tools` चलाएँ। macOS पर, Homebrew से वर्तमान bash और `bash-completion@2` इंस्टॉल करें।

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

इसे `~/.zshrc` में `compinit` से पहले जोड़ें:

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Oh My Zsh उपयोगकर्ता इसके बजाय `_ai-i18n-tools` को `~/.oh-my-zsh/completions` में लिख सकते हैं।

<a id="fish"></a>
### fish

```fish
mkdir -p ~/.config/fish/completions
ai-i18n-tools completions fish > ~/.config/fish/completions/ai-i18n-tools.fish
```

<a id="tcsh"></a>
### tcsh

```tcsh
mkdir -p ~/.tcsh/completions
ai-i18n-tools completions tcsh > ~/.tcsh/completions/ai-i18n-tools.tcsh
echo 'source ~/.tcsh/completions/ai-i18n-tools.tcsh' >> ~/.tcshrc
```

<a id="ksh93"></a>
### ksh93

```ksh
mkdir -p ~/.ksh/completions
ai-i18n-tools completions ksh > ~/.ksh/completions/ai-i18n-tools.ksh
echo '. ~/.ksh/completions/ai-i18n-tools.ksh' >> ~/.kshrc
```

<a id="powershell"></a>
### PowerShell

```powershell
$dir = Join-Path $HOME ".config/powershell/completions"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
ai-i18n-tools completions powershell > (Join-Path $dir "ai-i18n-tools.ps1")
Add-Content $PROFILE ". `"$dir/ai-i18n-tools.ps1`""
```

Windows पर, `completions install powershell` को `Documents\PowerShell\Completions\ai-i18n-tools.ps1` में लिखा जाता है। उस फ़ाइल को `$PROFILE` से डॉट-सोर्स (dot-source) करें।

<a id="refresh-after-an-upgrade"></a>
## अपग्रेड के बाद रिफ्रेश करें

इंस्टॉल की गई कंप्लीशन फ़ाइलें स्वचालित रूप से अपडेट हो जाती हैं। किसी अतिरिक्त कमांड की आवश्यकता नहीं है।

`ai-i18n-tools upgrade` बाहर निकलने से पहले उन्हें अपडेट कर देता है। `npm update`, `pnpm up`, स्टैंडअलोन इंस्टॉलर के दूसरे रन, या बदली गई बाइनरी के बाद, नए वर्ज़न का अगला कमांड वही अपडेट करता है।

एक फ़ाइल को तब फिर से लिखा जाता है जब उसमें अभी भी `ai-i18n-tools completion` मार्कर मौजूद हो और रिकॉर्ड किया गया वर्ज़न रनिंग CLI न हो। बिना इंस्टॉल की गई कंप्लीशन फ़ाइल वाला शेल वैसा ही रहता है। उसके बाद एक नया शेल खोलें ताकि वर्तमान सत्र नई स्क्रिप्ट को लोड कर सके।

अपडेट को तुरंत चलाने के लिए:

```bash
ai-i18n-tools completions refresh
```

इस रिफ्रेश को बंद करने के लिए `AI_I18N_NO_COMPLETION_REFRESH` सेट करें, जिसमें ऊपर दिया गया कमांड भी शामिल है। CI वातावरण भी इसे छोड़ देते हैं।

<a id="what-tab-completes"></a>
## टैब क्या पूरा करता है

- कमांड नाम, जिसमें `dash` और `glossary-review` सब-कमांड शामिल हैं
- वर्तमान कमांड के लिए फ़्लैग, जिसमें `--no-ui` जैसे नेगेटेड फ़्लैग शामिल हैं
- फ़्लैग के लिए ज्ञात मान जैसे `--provider`, `--template`, `--ui-lang`, `--locale`, `--prompt-format`, और `--type`
- पाथ फ़्लैग के लिए फ़ाइल या निर्देशिका नाम जैसे `--config`, `--path`, और `--file`

`--locale` बंडल की गई भाषा सूची का उपयोग करता है। `--ui-block` और प्रोजेक्ट कॉन्फ़िगरेशन से कस्टम प्रदाता कुंजियों को फ्री टेक्स्ट के रूप में छोड़ दिया जाता है।
