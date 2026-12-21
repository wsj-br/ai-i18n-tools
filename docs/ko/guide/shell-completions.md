<a id="shell-completions"></a>
# 셸 자동 완성

Tab 자동 완성은 `ai-i18n-tools` 명령어, 플래그 및 로캘, 공급자, 템플릿과 같은 일반적인 값을 제안합니다. 스크립트는 정적입니다. 설치 후에는 Tab 키가 셸 내부에서 유지되며 CLI를 시작하지 않습니다.

`ai-i18n-tools`은(는) `PATH`에 있어야 합니다. 일치하는 셸 함수를 정의하지 않는 한 자동 완성은 `npx ai-i18n-tools` 또는 `pnpm dlx ai-i18n-tools`에 연결되지 않습니다.

최초 설치는 선택 사항입니다. 이후 업그레이드 시 이미 설치된 자동 완성 파일이 덮어쓰기 됩니다. [업그레이드 후 새로 고침](#refresh-after-an-upgrade)을 참조하세요.

## 지원되는 셸

| 셸 | 프로그래밍 가능한 자동 완성 |
| --- | --- |
| bash 4+ | 예. 지연 로딩을 위해 `bash-completion` 패키지를 설치하세요. |
| zsh | 예. `compinit`이(가) 필요합니다. |
| fish | 예. |
| tcsh | 예. 공백이 포함된 제안은 신뢰할 수 없습니다. |
| ksh93 / ksh93u+m | 예. 셸이 `complete` / `compgen`을(를) 제공하는 경우입니다. |
| PowerShell | 예. |

POSIX `sh` 및 dash에는 Tab 자동 완성이 없습니다. mksh, pdksh, ksh88 및 csh는 파일 및 명령어 이름만 완성합니다. 명령어 완성을 사용하려면 bash, zsh 또는 fish를 사용하세요.

`source <(ai-i18n-tools completions zsh)`을(를) 시작 파일에 넣지 마세요. 그러면 새 터미널을 열 때마다 CLI가 시작됩니다. 스크립트를 파일에 한 번만 작성하세요.

## 설치

스크립트 출력:

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion`은(는) `completions`의 별칭입니다.

현재 셸의 파일을 사용자 자동 완성 디렉터리에 작성:

```bash
ai-i18n-tools completions install
```

다른 셸을 설치하려면 셸 이름을 전달하세요: `ai-i18n-tools completions install zsh`.

### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

셸을 다시 로드하거나 `source ~/.local/share/bash-completion/completions/ai-i18n-tools`을(를) 실행하세요. macOS의 경우 Homebrew에서 최신 bash 및 `bash-completion@2`을(를) 설치하세요.

### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

`compinit` 이전에 `~/.zshrc`에 다음을 추가하십시오:

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Oh My Zsh 사용자는 대신 `~/.oh-my-zsh/completions`에 `_ai-i18n-tools`을(를) 작성할 수 있습니다.

### fish

```fish
mkdir -p ~/.config/fish/completions
ai-i18n-tools completions fish > ~/.config/fish/completions/ai-i18n-tools.fish
```

### tcsh

```tcsh
mkdir -p ~/.tcsh/completions
ai-i18n-tools completions tcsh > ~/.tcsh/completions/ai-i18n-tools.tcsh
echo 'source ~/.tcsh/completions/ai-i18n-tools.tcsh' >> ~/.tcshrc
```

### ksh93

```ksh
mkdir -p ~/.ksh/completions
ai-i18n-tools completions ksh > ~/.ksh/completions/ai-i18n-tools.ksh
echo '. ~/.ksh/completions/ai-i18n-tools.ksh' >> ~/.kshrc
```

### PowerShell

```powershell
$dir = Join-Path $HOME ".config/powershell/completions"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
ai-i18n-tools completions powershell > (Join-Path $dir "ai-i18n-tools.ps1")
Add-Content $PROFILE ". `"$dir/ai-i18n-tools.ps1`""
```

Windows에서는 `completions install powershell`이(가) `Documents\PowerShell\Completions\ai-i18n-tools.ps1`을(를) 작성합니다. `$PROFILE`에서 해당 파일을 점 소스(dot-source)하십시오.

## 업그레이드 후 새로 고침

`ai-i18n-tools upgrade`은(는) 새 CLI에 이미 설치된 완성 파일을 새로 고치도록 요청합니다. 새 버전의 첫 번째 일반 명령도 동일한 확인을 수행합니다. 이는 `npm update`, `pnpm up`, 독립형 설치 관리자의 두 번째 실행 및 수동 바이너리 교체에 적용됩니다.

새로 고침은 파일에 `ai-i18n-tools completion` 마커가 여전히 포함되어 있을 때만 파일을 다시 작성합니다. 완성 기능이 설치된 적이 없는 셸에 대해서는 파일을 생성하지 않습니다. 새로 고침 후 새 셸을 열어 현재 세션이 새 스크립트를 로드하도록 하십시오.

직접 동일한 확인을 실행하십시오:

```bash
ai-i18n-tools completions refresh
```

자동 새로 고침을 건너뛰려면 `AI_I18N_NO_COMPLETION_REFRESH`을(를) 설정하십시오. CI 환경에서도 이를 건너뜁니다.

## Tab 키로 완성되는 항목

- `dash` 및 `glossary-review` 하위 명령을 포함한 명령 이름
- `--no-ui`와 같이 부정된 플래그를 포함한 현재 명령에 대한 플래그
- `--provider`, `--template`, `--ui-lang`, `--locale`, `--prompt-format` 및 `--type`과 같은 플래그에 대해 알려진 값
- `--config`, `--path` 및 `--file`과 같은 경로 플래그에 대한 파일 또는 디렉터리 이름

`--locale`은(는) 번들로 제공되는 언어 카탈로그를 사용합니다. `--ui-block` 및 프로젝트 구성의 사용자 지정 공급자 키는 자유 텍스트로 남겨집니다.
