# Changelog

## [2.104.0](https://github.com/ayunis-core/ayunis-core/compare/v2.103.0...v2.104.0) (2026-12-31)


### Features

* **chat:** answer with visuals where they are easier to read than text (AYC-2726) ([#3062](https://github.com/ayunis-core/ayunis-core/issues/3062)) ([5e73f62](https://github.com/ayunis-core/ayunis-core/commit/5e73f62fc1492b17b7c66657243c4b135c1a12c4))
* **environments:** remote environments for chats (AYC-2712) ([#3030](https://github.com/ayunis-core/ayunis-core/issues/3030)) ([acd1e12](https://github.com/ayunis-core/ayunis-core/commit/acd1e124681fb1df16cfccfe9ecb70f53af7619d))
* **outlook:** keep the pane's chat when switching emails (AYC-2694) ([#2999](https://github.com/ayunis-core/ayunis-core/issues/2999)) ([bc0c107](https://github.com/ayunis-core/ayunis-core/commit/bc0c107e29123c7c7cf6200b3a27d3bd7ddf8c36))


### Bug Fixes

* **environments:** default the environment runner to core.ayunis.com (AYC-2718) ([#3032](https://github.com/ayunis-core/ayunis-core/issues/3032)) ([c0fc5bd](https://github.com/ayunis-core/ayunis-core/commit/c0fc5bdcf171b44a1cd89d6e5228e6e208712b0f))
* **invites:** return INSUFFICIENT_SEATS when an organization is overbooked (AYC-2767) ([#3095](https://github.com/ayunis-core/ayunis-core/issues/3095)) ([231baa2](https://github.com/ayunis-core/ayunis-core/commit/231baa2e4f2cdb2906a9646569bade751718319c))
* **invites:** treat invites as expired from the exact expiry time on (AYC-2770) ([#3096](https://github.com/ayunis-core/ayunis-core/issues/3096)) ([9b09c40](https://github.com/ayunis-core/ayunis-core/commit/9b09c40faeb8d0dae2b6419971368bfcfb6e1465))
* **mcp:** skip the connection test for integrations that need user details (AYC-2765) ([#3053](https://github.com/ayunis-core/ayunis-core/issues/3053)) ([ec65261](https://github.com/ayunis-core/ayunis-core/commit/ec65261a8f0446ee6e18e7edfdd704d838e513df))
* **platform-config:** reject stored credits per euro of 0 or less (AYC-2768) ([#3051](https://github.com/ayunis-core/ayunis-core/issues/3051)) ([bcca1bf](https://github.com/ayunis-core/ayunis-core/commit/bcca1bf00826ab417f1cde8be6a3cf6daa5f09d2))
* **recordings:** treat minutes without content as not found (AYC-2769) ([#3086](https://github.com/ayunis-core/ayunis-core/issues/3086)) ([b8df837](https://github.com/ayunis-core/ayunis-core/commit/b8df83790df2805ee2a8f12a86b2b61ca4b36b27))
* **users:** allow organization subdomains that start with a provider name (AYC-2763) ([#3090](https://github.com/ayunis-core/ayunis-core/issues/3090)) ([3fbef00](https://github.com/ayunis-core/ayunis-core/commit/3fbef00a0e5c2332f24fcb4929b1778a97b9b4ef))
* **users:** block private email providers the same way everywhere (AYC-2764) ([#3043](https://github.com/ayunis-core/ayunis-core/issues/3043)) ([3f16da4](https://github.com/ayunis-core/ayunis-core/commit/3f16da4ccd44ea8593376456af96d833c9138f41))
* **users:** reject reset links early for users without a local password (AYC-2766) ([#3045](https://github.com/ayunis-core/ayunis-core/issues/3045)) ([93a5ea3](https://github.com/ayunis-core/ayunis-core/commit/93a5ea39d3325663448e9bf1eebb3a2564730dbe))


### Code Refactoring

* **academy-access:** move the academy access rules into the domain (AYC-2742) ([#3065](https://github.com/ayunis-core/ayunis-core/issues/3065)) ([947de38](https://github.com/ayunis-core/ayunis-core/commit/947de38de091239c5721d793be16109c9e094619))
* **academy:** move the academy rules into the domain (AYC-2743) ([#3063](https://github.com/ayunis-core/ayunis-core/issues/3063)) ([d3b77a3](https://github.com/ayunis-core/ayunis-core/commit/d3b77a343c32d86e7aa99715acb89bbb049fc08c))
* **advent-calendar:** move the door and quiz rules into the domain (AYC-2761) ([#3075](https://github.com/ayunis-core/ayunis-core/issues/3075)) ([15799a6](https://github.com/ayunis-core/ayunis-core/commit/15799a609fa39f1e7d135792483f2f4bcfd8efb2))
* **anonymization:** move the whitelist and mask rules into the domain (AYC-2758) ([#3066](https://github.com/ayunis-core/ayunis-core/issues/3066)) ([2a58b01](https://github.com/ayunis-core/ayunis-core/commit/2a58b016a8e920147f7d102616beb461bd3ed4b3))
* **api-keys:** move the api key rules into the domain (AYC-2735) ([#3049](https://github.com/ayunis-core/ayunis-core/issues/3049)) ([57820ea](https://github.com/ayunis-core/ayunis-core/commit/57820ea1bcb435c8985730beca939951a5179808))
* **chat:** split the shared chat into an engine and composable parts (AYC-2693) ([#3009](https://github.com/ayunis-core/ayunis-core/issues/3009)) ([76511de](https://github.com/ayunis-core/ayunis-core/commit/76511de6eba930ab94e962fa7f8f825b05ffc015))
* **credit-limits:** move the credit limit rules into the domain (AYC-2736) ([#3088](https://github.com/ayunis-core/ayunis-core/issues/3088)) ([24b6bb9](https://github.com/ayunis-core/ayunis-core/commit/24b6bb9d1fc97849f7770798c1e55c73b2435fb1))
* **documents:** move the typography fallback into the domain (AYC-2762) ([#3080](https://github.com/ayunis-core/ayunis-core/issues/3080)) ([9d6d682](https://github.com/ayunis-core/ayunis-core/commit/9d6d6827b33be7fdff16b2d788e1f3cdacba0c4f))
* **environments:** decide in the domain whom an environment reaches (AYC-2760) ([#3070](https://github.com/ayunis-core/ayunis-core/issues/3070)) ([a0c8f05](https://github.com/ayunis-core/ayunis-core/commit/a0c8f05715c99143544860988f9a66b2ede4d410))
* **favorites:** move the reorder rule into the domain (AYC-2761) ([#3073](https://github.com/ayunis-core/ayunis-core/issues/3073)) ([218af9a](https://github.com/ayunis-core/ayunis-core/commit/218af9a6da134b76d0c94982fed7d2b62c6a6fde))
* **invites:** move the invite rules into the domain (AYC-2729) ([#3094](https://github.com/ayunis-core/ayunis-core/issues/3094)) ([fcbd953](https://github.com/ayunis-core/ayunis-core/commit/fcbd9534f3091916ad9ffc1f49f84974eebcf641))
* **knowledge-base-sync:** move the sync rules into the domain (AYC-2747) ([#3089](https://github.com/ayunis-core/ayunis-core/issues/3089)) ([3bed280](https://github.com/ayunis-core/ayunis-core/commit/3bed2803da6509611f5059c6da667482e9764141))
* **knowledge-bases:** move the knowledge base rules into the domain (AYC-2746) ([#3084](https://github.com/ayunis-core/ayunis-core/issues/3084)) ([5b33471](https://github.com/ayunis-core/ayunis-core/commit/5b33471ef0c59318796e745e6a37ca342d00e376))
* **letterheads:** move the change and margin rules into the domain (AYC-2762) ([#3081](https://github.com/ayunis-core/ayunis-core/issues/3081)) ([97a1822](https://github.com/ayunis-core/ayunis-core/commit/97a18229bbd4b705ea181b13d6fbd6e1cd8adaac))
* **mcp:** decide in the domain when an oauth client is required (AYC-2753) ([#3055](https://github.com/ayunis-core/ayunis-core/issues/3055)) ([d133520](https://github.com/ayunis-core/ayunis-core/commit/d133520beaf204cc626005894e6dac875c031d8c))
* **mcp:** decide in the domain whether a user is authorized (AYC-2753) ([#3054](https://github.com/ayunis-core/ayunis-core/issues/3054)) ([635b9c7](https://github.com/ayunis-core/ayunis-core/commit/635b9c718fb289f60471036a0819d63faab3e9d1))
* **mcp:** decide in the domain which config value wins (AYC-2753) ([#3057](https://github.com/ayunis-core/ayunis-core/issues/3057)) ([fcaa6b9](https://github.com/ayunis-core/ayunis-core/commit/fcaa6b9a8fa32a49a3edf8e866a212f65350601e))
* **mcp:** move the config schema rules into the domain (AYC-2753) ([#3056](https://github.com/ayunis-core/ayunis-core/issues/3056)) ([117e45d](https://github.com/ayunis-core/ayunis-core/commit/117e45d2a53f3d117d83aba1a0a30b717fda694e))
* **mcp:** move the schema change rules into the domain (AYC-2753) ([#3058](https://github.com/ayunis-core/ayunis-core/issues/3058)) ([db32936](https://github.com/ayunis-core/ayunis-core/commit/db32936596cf5dd865359e172591b0113a360093))
* **mcp:** move the server url rules into the domain (AYC-2753) ([#3059](https://github.com/ayunis-core/ayunis-core/issues/3059)) ([3c7a4ec](https://github.com/ayunis-core/ayunis-core/commit/3c7a4ecc9a11a927e502fdfc53eba2cbe0f4a0af))
* **memory:** move the memory entry rules into the domain (AYC-2761) ([#3074](https://github.com/ayunis-core/ayunis-core/issues/3074)) ([4019b06](https://github.com/ayunis-core/ayunis-core/commit/4019b067e3c2ef4046b528e8e91faabb19a53b78))
* **messages:** move the message rules into the domain (AYC-2756) ([#3083](https://github.com/ayunis-core/ayunis-core/issues/3083)) ([79888a7](https://github.com/ayunis-core/ayunis-core/commit/79888a714cd771621cf456b4e22ab9637f5a048b))
* **models:** decide in the domain when stored vectors become unusable (AYC-2744) ([#3111](https://github.com/ayunis-core/ayunis-core/issues/3111)) ([99ea992](https://github.com/ayunis-core/ayunis-core/commit/99ea99284d95c8e3615ddd906319c7486e04ddcf))
* **models:** decide in the domain which default model wins (AYC-2744) ([#3106](https://github.com/ayunis-core/ayunis-core/issues/3106)) ([5bd0904](https://github.com/ayunis-core/ayunis-core/commit/5bd090421f2bf65d1c976a60d2509dcf0da241d0))
* **models:** decide in the domain which grant can be a default (AYC-2744) ([#3109](https://github.com/ayunis-core/ayunis-core/issues/3109)) ([9ba2c0c](https://github.com/ayunis-core/ayunis-core/commit/9ba2c0ce68337781be775917c2e38e91060df6ac))
* **models:** merge the grants of several teams in the domain (AYC-2744) ([#3107](https://github.com/ayunis-core/ayunis-core/issues/3107)) ([3ed3d58](https://github.com/ayunis-core/ayunis-core/commit/3ed3d58cded5b206da57cb5fdad2ef939df0f7d0))
* **models:** move the model mode rules into the domain (AYC-2744) ([#3105](https://github.com/ayunis-core/ayunis-core/issues/3105)) ([c9170e8](https://github.com/ayunis-core/ayunis-core/commit/c9170e8e5d10d593a420fe7aeb8a1beab1e7fcc1))
* **models:** move the permitted model limits into the domain (AYC-2744) ([#3108](https://github.com/ayunis-core/ayunis-core/issues/3108)) ([e5920f0](https://github.com/ayunis-core/ayunis-core/commit/e5920f01081f75c6fcbba1244cf811f0204c4fab))
* **models:** move the token cost rules into the domain (AYC-2744) ([#3110](https://github.com/ayunis-core/ayunis-core/issues/3110)) ([29201b2](https://github.com/ayunis-core/ayunis-core/commit/29201b29bdf904fcd954c7c4970475f3e2a3f37b))
* **notifications:** move the text limits into the domain (AYC-2761) ([#3076](https://github.com/ayunis-core/ayunis-core/issues/3076)) ([344adcf](https://github.com/ayunis-core/ayunis-core/commit/344adcf8cb79b6fa2e2fab55875c7b7903035cef))
* **onboarding:** move the onboarding stage rules into the domain (AYC-2734) ([#3064](https://github.com/ayunis-core/ayunis-core/issues/3064)) ([3f3a16f](https://github.com/ayunis-core/ayunis-core/commit/3f3a16f23cbdf5723258e7c7c1405e1d2f0a1570))
* **oparl:** move the OParl rules into the domain layer (AYC-2749) ([#3067](https://github.com/ayunis-core/ayunis-core/issues/3067)) ([6f8f18f](https://github.com/ayunis-core/ayunis-core/commit/6f8f18fd8dd69ee15e0da6349dd199fdeacc05dc))
* **orgs:** move the org name and ip allowlist rules into the domain (AYC-2759) ([#3068](https://github.com/ayunis-core/ayunis-core/issues/3068)) ([5afadc4](https://github.com/ayunis-core/ayunis-core/commit/5afadc4d27e7691103fec8857248fbf80e387f96))
* **recording-templates:** move the usability and built-in rules into the domain (AYC-2760) ([#3071](https://github.com/ayunis-core/ayunis-core/issues/3071)) ([c69c601](https://github.com/ayunis-core/ayunis-core/commit/c69c601d81cfd0d710ebc8a6ea13142b86925904))
* **recordings:** move the recording rules into the domain (AYC-2752) ([#3085](https://github.com/ayunis-core/ayunis-core/issues/3085)) ([34c5386](https://github.com/ayunis-core/ayunis-core/commit/34c5386434ab69a4475e3cf261a18a50e86aa9f0))
* **release-notes:** move the sync rules into the domain (AYC-2761) ([#3077](https://github.com/ayunis-core/ayunis-core/issues/3077)) ([153915f](https://github.com/ayunis-core/ayunis-core/commit/153915f7c4a612ff7292724d381d092c241813d9))
* **retrievers:** move the file and URL retrieval rules into the domain (AYC-2748) ([#3052](https://github.com/ayunis-core/ayunis-core/issues/3052)) ([ad7b13c](https://github.com/ayunis-core/ayunis-core/commit/ad7b13c5f433f471ba3c11311047da88f210eabd))
* **routines:** move the routine rules into the domain (AYC-2760) ([#3069](https://github.com/ayunis-core/ayunis-core/issues/3069)) ([4ea0368](https://github.com/ayunis-core/ayunis-core/commit/4ea0368b1d4c538aa2fcbb5cc7e529bdacece56a))
* **runs:** move personal context and history rules into the domain (AYC-2755) ([#3092](https://github.com/ayunis-core/ayunis-core/issues/3092)) ([5498577](https://github.com/ayunis-core/ayunis-core/commit/5498577fb8f3ff7c60e607dd5ef081d687499a5a))
* **runs:** move the tool approval rules into the domain (AYC-2755) ([#3091](https://github.com/ayunis-core/ayunis-core/issues/3091)) ([30bcf29](https://github.com/ayunis-core/ayunis-core/commit/30bcf29af120509bae289a266951a04f5f0897fa))
* **sessions:** move the session and sign-in rules into the domain (AYC-2733) ([#3048](https://github.com/ayunis-core/ayunis-core/issues/3048)) ([5d924e3](https://github.com/ayunis-core/ayunis-core/commit/5d924e3e1aa983981cb17791d275ec14a8a3082e))
* **skill-templates:** move the distribution mode rules into the domain (AYC-2760) ([#3072](https://github.com/ayunis-core/ayunis-core/issues/3072)) ([a8547d3](https://github.com/ayunis-core/ayunis-core/commit/a8547d3ff5c49ccb31e1a7fce385ee80e942fe8a))
* **skills:** move the knowledge base link rule into the domain (AYC-2750) ([#3098](https://github.com/ayunis-core/ayunis-core/issues/3098)) ([9ac23f7](https://github.com/ayunis-core/ayunis-core/commit/9ac23f7711aad0829a96543265d353813b2c66de))
* **skills:** move the link and capacity rules into the domain (AYC-2750) ([#3101](https://github.com/ayunis-core/ayunis-core/issues/3101)) ([eb49af0](https://github.com/ayunis-core/ayunis-core/commit/eb49af0b70f9ca50f50b0790b50b27fa50a71a3b))
* **skills:** move the owner change rules into the domain (AYC-2750) ([#3099](https://github.com/ayunis-core/ayunis-core/issues/3099)) ([bab5150](https://github.com/ayunis-core/ayunis-core/commit/bab5150410f44a189b5689027577cce4b32bbeb6))
* **skills:** move the pin rules into the domain (AYC-2750) ([#3100](https://github.com/ayunis-core/ayunis-core/issues/3100)) ([cf4bc03](https://github.com/ayunis-core/ayunis-core/commit/cf4bc033b2e2ea285e844b7d4272101e978c160b))
* **skills:** move the required environment rule into the domain (AYC-2750) ([#3103](https://github.com/ayunis-core/ayunis-core/issues/3103)) ([0bce738](https://github.com/ayunis-core/ayunis-core/commit/0bce7389c0c64ff91b4336b10fa1f29d8e7af6e8))
* **skills:** move the unique name rules into the domain (AYC-2750) ([#3102](https://github.com/ayunis-core/ayunis-core/issues/3102)) ([c6fad86](https://github.com/ayunis-core/ayunis-core/commit/c6fad86dccf0e295bec7dc31c5988c42f0806368))
* **sources:** move the source rules into the domain (AYC-2745) ([#3041](https://github.com/ayunis-core/ayunis-core/issues/3041)) ([1892d13](https://github.com/ayunis-core/ayunis-core/commit/1892d13ddc2244eba6bcd0577138aa4bacda1de0))
* **sso:** decide in one place whether a connection is usable (AYC-2730) ([#3115](https://github.com/ayunis-core/ayunis-core/issues/3115)) ([3c0c3bb](https://github.com/ayunis-core/ayunis-core/commit/3c0c3bbd6b19a73d3cfb75e5e24d30d5c84e6841))
* **sso:** decide in one place which identities are admitted (AYC-2730) ([#3116](https://github.com/ayunis-core/ayunis-core/issues/3116)) ([972e149](https://github.com/ayunis-core/ayunis-core/commit/972e149c5134419b7d2bd9f83a4c4a5a4a565983))
* **sso:** move the account linking rules into the domain (AYC-2730) ([#3118](https://github.com/ayunis-core/ayunis-core/issues/3118)) ([081768e](https://github.com/ayunis-core/ayunis-core/commit/081768ea7634421f5ed634b7881680f3bdd140b2))
* **sso:** move the admission of new users into the domain (AYC-2730) ([#3117](https://github.com/ayunis-core/ayunis-core/issues/3117)) ([c3fe683](https://github.com/ayunis-core/ayunis-core/commit/c3fe6831403edc6e3ee0b4684658436f00c3bc14))
* **sso:** move the login switch rules into the domain (AYC-2730) ([#3114](https://github.com/ayunis-core/ayunis-core/issues/3114)) ([82c052d](https://github.com/ayunis-core/ayunis-core/commit/82c052deb65bcd93b34652b4e13f1129aa7f0491))
* **sso:** move the mapping change rules into the domain (AYC-2730) ([#3113](https://github.com/ayunis-core/ayunis-core/issues/3113)) ([dad44a6](https://github.com/ayunis-core/ayunis-core/commit/dad44a69bbdbb4b5ba1b896492368497e8a46574))
* **storage:** move the orphan purge rule into the domain (AYC-2762) ([#3079](https://github.com/ayunis-core/ayunis-core/issues/3079)) ([508e211](https://github.com/ayunis-core/ayunis-core/commit/508e211a1f25724668b714c963564cd872dddb81))
* **subscriptions:** move the subscription rules into the domain (AYC-2721) ([#3034](https://github.com/ayunis-core/ayunis-core/issues/3034)) ([4e14ec8](https://github.com/ayunis-core/ayunis-core/commit/4e14ec8fb236bac6b44650b57c81972fe9f7eb21))
* **subscriptions:** move the trial and remaining subscription rules into the domain (AYC-2738) ([#3050](https://github.com/ayunis-core/ayunis-core/issues/3050)) ([017422f](https://github.com/ayunis-core/ayunis-core/commit/017422fea55f2f0c244af0bc6817a1e22558f776))
* **teams:** move the team rules into the domain (AYC-2731) ([#3040](https://github.com/ayunis-core/ayunis-core/issues/3040)) ([46e3ca3](https://github.com/ayunis-core/ayunis-core/commit/46e3ca3ee96d047d7482b49b6c93b9893eb291e3))
* **threads:** move the thread rules into the domain (AYC-2754) ([#3047](https://github.com/ayunis-core/ayunis-core/issues/3047)) ([a813a45](https://github.com/ayunis-core/ayunis-core/commit/a813a459cd5baa0581d950420b4a1f78f6a6eda4))
* **transcriptions:** move the audio and speaker rules into the domain (AYC-2762) ([#3082](https://github.com/ayunis-core/ayunis-core/issues/3082)) ([6168e23](https://github.com/ayunis-core/ayunis-core/commit/6168e23b829556db7e3b2c095fb4ad78c90d0a6d))
* **users:** move the user rules into the domain (AYC-2728) ([#3044](https://github.com/ayunis-core/ayunis-core/issues/3044)) ([a6bd315](https://github.com/ayunis-core/ayunis-core/commit/a6bd3151fa60afbeef4fe0971d2b95662cd483be))
* **workspaces:** move the workspace rules into the domain (AYC-2751) ([#3042](https://github.com/ayunis-core/ayunis-core/issues/3042)) ([20ad75f](https://github.com/ayunis-core/ayunis-core/commit/20ad75f0b5aaa2e2d3b6983e0fb4316e4bb6b682))


### Documentation

* **agents:** sync complexity gate command and fixture path from agentfiles (AYC-000) ([#3038](https://github.com/ayunis-core/ayunis-core/issues/3038)) ([784a780](https://github.com/ayunis-core/ayunis-core/commit/784a780a05a84062bef94460b1f3eae9664fff89))


### CI/CD

* **backend:** keep business rules in the domain layer (AYC-2720) ([#3033](https://github.com/ayunis-core/ayunis-core/issues/3033)) ([d4469ce](https://github.com/ayunis-core/ayunis-core/commit/d4469cef17d3d20caea0ca78b9477a5681623a84))

## [2.103.0](https://github.com/ayunis-core/ayunis-core/compare/v2.102.0...v2.103.0) (2026-12-29)


### Features

* **runs:** log how long a model call takes to start answering (AYC-2390) ([#3016](https://github.com/ayunis-core/ayunis-core/issues/3016)) ([410a6c1](https://github.com/ayunis-core/ayunis-core/commit/410a6c1d819c44906a512e278e54994796553723))


### Bug Fixes

* **runs:** retry model calls the provider never answered (AYC-1449) ([#3015](https://github.com/ayunis-core/ayunis-core/issues/3015)) ([40e7ae8](https://github.com/ayunis-core/ayunis-core/commit/40e7ae8cae9ab9ad72abed6c503a8e70c4e50f33))

## [2.102.0](https://github.com/ayunis-core/ayunis-core/compare/v2.101.0...v2.102.0) (2026-12-28)


### Features

* **artifacts:** add interactive dashboards and diagrams (AYC-2603) ([#2954](https://github.com/ayunis-core/ayunis-core/issues/2954)) ([d5fc61b](https://github.com/ayunis-core/ayunis-core/commit/d5fc61b12854f2c03ce9270407e0f4a5eb580194))
* **artifacts:** add slide decks with powerpoint export (AYC-2634) ([#2983](https://github.com/ayunis-core/ayunis-core/issues/2983)) ([fea769d](https://github.com/ayunis-core/ayunis-core/commit/fea769dda845aeb5f01f2a50d41ac33d8b87d5a3))
* **chat:** let the ai activate integrations on demand (AYC-2609) ([#2948](https://github.com/ayunis-core/ayunis-core/issues/2948)) ([26f130e](https://github.com/ayunis-core/ayunis-core/commit/26f130ee08ce9287a8b2dd98577bb6f5b10f7342))
* **chat:** show a jump-to-latest arrow when viewing earlier messages (AYC-2012) ([#2945](https://github.com/ayunis-core/ayunis-core/issues/2945)) ([bbf8b0f](https://github.com/ayunis-core/ayunis-core/commit/bbf8b0fb406417569d3069176992456936d4bb57))
* **models:** add melious provider and retire synaforce (AYC-2655) ([#2986](https://github.com/ayunis-core/ayunis-core/issues/2986)) ([2b54e6b](https://github.com/ayunis-core/ayunis-core/commit/2b54e6b8633548733073d4770d24fa88c6219d74))
* **notifications:** notify users when a knowledge base is made available to them (AYC-2501) ([#2943](https://github.com/ayunis-core/ayunis-core/issues/2943)) ([05d6c74](https://github.com/ayunis-core/ayunis-core/commit/05d6c743cd0a3a3abc56d124c30754cd7c733d81))
* **recordings:** add minutes templates for meetings (AYC-2588) ([#2932](https://github.com/ayunis-core/ayunis-core/issues/2932)) ([b311c12](https://github.com/ayunis-core/ayunis-core/commit/b311c12dc3645e7473434df269de8c2913f53323))


### Bug Fixes

* **anonymization:** keep messages alive across an anonymizer restart (AYC-1702) ([#2764](https://github.com/ayunis-core/ayunis-core/issues/2764)) ([b56cae9](https://github.com/ayunis-core/ayunis-core/commit/b56cae9c34fefc16688d09717d440fefbc3d3721))
* **anonymization:** stop masking placeholders that are already in the text (AYC-2364) ([#2797](https://github.com/ayunis-core/ayunis-core/issues/2797)) ([9fa16d1](https://github.com/ayunis-core/ayunis-core/commit/9fa16d1752fc21b0e2c5ce7dd4fae1e74bbc2696))
* **chat:** show a fallback when the map cannot use WebGL2 (AYC-2622) ([#2994](https://github.com/ayunis-core/ayunis-core/issues/2994)) ([639b1c9](https://github.com/ayunis-core/ayunis-core/commit/639b1c9b1838a3ef0a12a9d92c44aa911009f58b))
* **chat:** show failed image generations as failed (AYC-2337) ([#2951](https://github.com/ayunis-core/ayunis-core/issues/2951)) ([436096f](https://github.com/ayunis-core/ayunis-core/commit/436096f19d80a06a1d0ee8ab91b9a5d577d27637))
* **errors:** stop reporting unsatisfiable range requests as incidents (AYC-2340) ([#2750](https://github.com/ayunis-core/ayunis-core/issues/2750)) ([c3ebf46](https://github.com/ayunis-core/ayunis-core/commit/c3ebf46bebfd4e3ccf7f25ab40d9c3d559044a61))
* **observability:** stop reporting document-processing slot yields as errors (AYC-2647) ([#2993](https://github.com/ayunis-core/ayunis-core/issues/2993)) ([8d3d8bf](https://github.com/ayunis-core/ayunis-core/commit/8d3d8bf515cdfb3988190d339163cd6cfee8b2ed))
* **retrievers:** give ayunis ocr pages a 60 s deadline after a batch timeout (AYC-2699) ([#3012](https://github.com/ayunis-core/ayunis-core/issues/3012)) ([2efb434](https://github.com/ayunis-core/ayunis-core/commit/2efb434a0fa7d5dfc9ff2840dab0c12388f1cd81))
* **retrievers:** report corrupt PDF content streams as unprocessable (AYC-1809) ([#2796](https://github.com/ayunis-core/ayunis-core/issues/2796)) ([1e6c8ab](https://github.com/ayunis-core/ayunis-core/commit/1e6c8ab1e496fa2cf7ce0f52e72d733fdbf2c1c4))
* **threads:** delete a chat's uploaded files with the chat (AYC-2666) ([#2992](https://github.com/ayunis-core/ayunis-core/issues/2992)) ([df185f8](https://github.com/ayunis-core/ayunis-core/commit/df185f870f3dcf08045706b413b76644a79d03fe))
* **threads:** raise chat source limit to 50 (AYC-2626) ([#2958](https://github.com/ayunis-core/ayunis-core/issues/2958)) ([eda5af7](https://github.com/ayunis-core/ayunis-core/commit/eda5af7318817e98290338ddf1963871d326739f))
* **ui:** close dialog overlay and content together so a quick reopen stays open (AYC-2700) ([#3013](https://github.com/ayunis-core/ayunis-core/issues/3013)) ([4a9b0eb](https://github.com/ayunis-core/ayunis-core/commit/4a9b0eb1a90f9f3b7f4c007e888814ab6a05fea8))
* **ui:** close sheet overlay and panel together so a quick reopen stays open (AYC-2701) ([#3014](https://github.com/ayunis-core/ayunis-core/issues/3014)) ([8871c3b](https://github.com/ayunis-core/ayunis-core/commit/8871c3b10817d53b73a4f6c84a3fe0bf1257c6f5))
* **ui:** stop transition timing from speeding up pulse and spin animations (AYC-2627) ([#2987](https://github.com/ayunis-core/ayunis-core/issues/2987)) ([bc26709](https://github.com/ayunis-core/ayunis-core/commit/bc26709d43a4cb577ff8f772c3b01cbf9bf23e7a))
* **workspaces:** fix the 500 when sorting workspaces by name (AYC-2543) ([#2900](https://github.com/ayunis-core/ayunis-core/issues/2900)) ([30559a4](https://github.com/ayunis-core/ayunis-core/commit/30559a45b755a4ae7564047fbf90fef96954b7eb))


### Performance Improvements

* **sources:** stop loading full sources to delete them (AYC-1785) ([#2795](https://github.com/ayunis-core/ayunis-core/issues/2795)) ([d5a28e7](https://github.com/ayunis-core/ayunis-core/commit/d5a28e7a6f380bb8bc60b50409f5b4d78939aea8))


### Code Refactoring

* **ui:** share pagination across web and office (AYC-2641) ([#2990](https://github.com/ayunis-core/ayunis-core/issues/2990)) ([ac514fb](https://github.com/ayunis-core/ayunis-core/commit/ac514fb1862d4b040b521ae719eeb755fc8a73cf))


### Documentation

* **repo:** remove the legacy _docs planning folder (AYC-000) ([#2965](https://github.com/ayunis-core/ayunis-core/issues/2965)) ([250d3ef](https://github.com/ayunis-core/ayunis-core/commit/250d3ef7435d5a24d3c32451f2a1db1a0e2141c7))


### Tests

* **e2e:** cover activating integrations on demand (AYC-2610) ([#2952](https://github.com/ayunis-core/ayunis-core/issues/2952)) ([026272a](https://github.com/ayunis-core/ayunis-core/commit/026272a87997ef653379001f2a51c403164e5a69))


### Miscellaneous

* **connect-sdk:** keep the core connect api spec in the root openapi folder (AYC-000) ([#2960](https://github.com/ayunis-core/ayunis-core/issues/2960)) ([93a5455](https://github.com/ayunis-core/ayunis-core/commit/93a5455f37bd7b476d3340eb21f3d3d62d64497e))
* **deploy:** keep the nginx update loader in the repository root (AYC-000) ([#2964](https://github.com/ayunis-core/ayunis-core/issues/2964)) ([fb39ec5](https://github.com/ayunis-core/ayunis-core/commit/fb39ec5982d9569abff59276f10735f027c2c32a))
* **deps:** bump vite to 8.3.8 for the dev-server advisory (AYC-000) ([#2972](https://github.com/ayunis-core/ayunis-core/issues/2972)) ([b429a28](https://github.com/ayunis-core/ayunis-core/commit/b429a2832c3777d6abb256ccc62ed83f6ab0d3e1))
* **telemetry:** report document queue wait per priority (AYC-2656) ([#2995](https://github.com/ayunis-core/ayunis-core/issues/2995)) ([d9e1096](https://github.com/ayunis-core/ayunis-core/commit/d9e10968d4c2cb3c7713e90aa410de1e63d8e1d4))


### CI/CD

* **e2e:** skip the merge-queue checks for release commits (AYC-000) ([#2957](https://github.com/ayunis-core/ayunis-core/issues/2957)) ([8150b12](https://github.com/ayunis-core/ayunis-core/commit/8150b1237b7fa99d0b2585fe9ef7fedb62949830))

## [2.101.0](https://github.com/ayunis-core/ayunis-core/compare/v2.100.0...v2.101.0) (2026-12-16)


### Features

* **notifications:** notify users about organization changes that affect them (AYC-1865) ([#2925](https://github.com/ayunis-core/ayunis-core/issues/2925)) ([bea54ae](https://github.com/ayunis-core/ayunis-core/commit/bea54ae5e8169eb6952445eec17fd4e74b662be5))
* **retrievers:** ocr chat uploads ahead of background processing (AYC-2581) ([#2923](https://github.com/ayunis-core/ayunis-core/issues/2923)) ([955b106](https://github.com/ayunis-core/ayunis-core/commit/955b106744fcfaa014d6ec02460a9ec05bd6c766))
* **subscriptions:** end cancelled usage-based subscriptions at month end (AYC-1169) ([#2895](https://github.com/ayunis-core/ayunis-core/issues/2895)) ([821967c](https://github.com/ayunis-core/ayunis-core/commit/821967c09862fdb4ec583b7901b029ad9ac8036e))
* **ui:** refresh the default design with soft surfaces and lavender accent (AYC-2570) ([#2912](https://github.com/ayunis-core/ayunis-core/issues/2912)) ([af3309f](https://github.com/ayunis-core/ayunis-core/commit/af3309ff03bd72b7b82cda2d5e40a134be138196))

## [2.100.0](https://github.com/ayunis-core/ayunis-core/compare/v2.99.0...v2.100.0) (2026-12-15)


### Features

* **academy:** import external training evidence from a csv file (AYC-2579) ([#2918](https://github.com/ayunis-core/ayunis-core/issues/2918)) ([0913208](https://github.com/ayunis-core/ayunis-core/commit/0913208bc5e9e96f0f762bbb6e9ed0614e1cf713))
* **academy:** let org admins record external training evidence (AYC-1708) ([#2896](https://github.com/ayunis-core/ayunis-core/issues/2896)) ([6921527](https://github.com/ayunis-core/ayunis-core/commit/6921527dd90b7597186e5b4e70579576cccff41e))
* **analytics:** track notification and release note opens in openpanel (AYC-1933) ([#2922](https://github.com/ayunis-core/ayunis-core/issues/2922)) ([af4d06f](https://github.com/ayunis-core/ayunis-core/commit/af4d06fcd34bfcada556138ed4e42a16a544eb45))
* **artifacts:** format spreadsheet xlsx exports (AYC-2100) ([#2905](https://github.com/ayunis-core/ayunis-core/issues/2905)) ([038ed52](https://github.com/ayunis-core/ayunis-core/commit/038ed525698fc7467e39e5b618f57b5fa639acd1))
* **chat:** offer the ask_user question card in every web chat (AYC-2565) ([#2902](https://github.com/ayunis-core/ayunis-core/issues/2902)) ([ffd6a95](https://github.com/ayunis-core/ayunis-core/commit/ffd6a95ac3e93f2a48048c5342c65480be58f2e6))
* **users:** let org admins export members and invitations as csv (AYC-2370) ([#2904](https://github.com/ayunis-core/ayunis-core/issues/2904)) ([2bda73b](https://github.com/ayunis-core/ayunis-core/commit/2bda73bea9a2efff2ac092c0c0e5ecbb567424bb))
* **workspaces:** notify users added to a workspace (AYC-1913) ([#2573](https://github.com/ayunis-core/ayunis-core/issues/2573)) ([d90f03d](https://github.com/ayunis-core/ayunis-core/commit/d90f03de89c91ceabe1593b0558e6674604e8bce))


### Bug Fixes

* **admin-users:** disable editing own profile from admin user list (AYC-2051) ([#2910](https://github.com/ayunis-core/ayunis-core/issues/2910)) ([03d9ccc](https://github.com/ayunis-core/ayunis-core/commit/03d9ccce0b24473d9138ab13b4be0ef483496230))
* **inference:** send openai tools without strict mode (AYC-2427) ([#2908](https://github.com/ayunis-core/ayunis-core/issues/2908)) ([354b134](https://github.com/ayunis-core/ayunis-core/commit/354b1344b3b7a4e642b2ec7ec92e80e1b9adc833))
* **knowledge-bases:** accept bare domains in the add website dialog (AYC-2257) ([#2911](https://github.com/ayunis-core/ayunis-core/issues/2911)) ([7cccd89](https://github.com/ayunis-core/ayunis-core/commit/7cccd8936a7aef456ee45fb1dbf2f962c8b15faa))
* **memory:** refetch memory settings when the page opens (AYC-2258) ([#2907](https://github.com/ayunis-core/ayunis-core/issues/2907)) ([c35b789](https://github.com/ayunis-core/ayunis-core/commit/c35b789474bb67a08a7cf543d8325ea867c3f1e5))
* **rag:** wrap and log failed single-index content deletes (AYC-2544) ([#2899](https://github.com/ayunis-core/ayunis-core/issues/2899)) ([d3a57cc](https://github.com/ayunis-core/ayunis-core/commit/d3a57ccd5d7ae031b66d12901c9b3d91d17e98a5))
* **spreadsheets:** require English formula syntax in spreadsheet tools (AYC-2098) ([#2919](https://github.com/ayunis-core/ayunis-core/issues/2919)) ([3a6fddf](https://github.com/ayunis-core/ayunis-core/commit/3a6fddff8bec34f852544f3ab2a28136f81ccfd0))


### Code Refactoring

* **backend:** remove non-use-case exports and empty the architecture baselines (AYC-2539) ([#2889](https://github.com/ayunis-core/ayunis-core/issues/2889)) ([c961717](https://github.com/ayunis-core/ayunis-core/commit/c9617173ee95d7244cd9e5cca29b4711a8a47de6))
* **notifications:** model notifications by what they link to (AYC-1913) ([#2608](https://github.com/ayunis-core/ayunis-core/issues/2608)) ([ab78fa4](https://github.com/ayunis-core/ayunis-core/commit/ab78fa4fefe682c1b5daa4f2753c4b6ff24a2c95))
* **runs:** classify runtime failures from typed terminal facts (AYC-1691) ([#2901](https://github.com/ayunis-core/ayunis-core/issues/2901)) ([a9aae69](https://github.com/ayunis-core/ayunis-core/commit/a9aae697c5fcc6a347960d6d00c0ad6b37a149b5))


### Documentation

* **skills:** sync feature-toggles from agentfiles (AYC-000) ([#2906](https://github.com/ayunis-core/ayunis-core/issues/2906)) ([846fbb0](https://github.com/ayunis-core/ayunis-core/commit/846fbb0672a0ed5ae1ee5bdc81816e412f3e96ab))

## [2.99.0](https://github.com/ayunis-core/ayunis-core/compare/v2.98.0...v2.99.0) (2026-12-14)


### Features

* **chat:** regenerate the last answer (AYC-2520) ([#2869](https://github.com/ayunis-core/ayunis-core/issues/2869)) ([3f13fee](https://github.com/ayunis-core/ayunis-core/commit/3f13fee6c51f14e0c4f3cc6f340466e46fb91834))
* **credit-rates:** list the orgs that have a credit rate on its own page (AYC-2556) ([#2897](https://github.com/ayunis-core/ayunis-core/issues/2897)) ([cf7188c](https://github.com/ayunis-core/ayunis-core/commit/cf7188c389da2e509c4ad4cfddeff3b005b51a03))


### Documentation

* **openai-compat:** point tool_choice comments at toInferenceToolChoice (AYC-2545) ([#2898](https://github.com/ayunis-core/ayunis-core/issues/2898)) ([509b6ec](https://github.com/ayunis-core/ayunis-core/commit/509b6ec6f1c10fb8de380e43d2f9c7935781b7c3))

## [2.98.0](https://github.com/ayunis-core/ayunis-core/compare/v2.97.0...v2.98.0) (2026-12-13)


### Features

* **chat:** load chat capabilities on demand (AYC-2023) ([#2476](https://github.com/ayunis-core/ayunis-core/issues/2476)) ([d75503b](https://github.com/ayunis-core/ayunis-core/commit/d75503bae96230863edac02cf8c6dbedc43983da))
* **credit-rates:** let super admins set per-org credit rates with a default for new orgs (AYC-2493) ([#2850](https://github.com/ayunis-core/ayunis-core/issues/2850)) ([ef27690](https://github.com/ayunis-core/ayunis-core/commit/ef2769020ef15efb3a34575eb505c6a838d1ea55))
* **feature-flags:** let super admins switch features per platform and organization (AYC-2510) ([#2864](https://github.com/ayunis-core/ayunis-core/issues/2864)) ([a51d446](https://github.com/ayunis-core/ayunis-core/commit/a51d4464da8ee2823b813ecaab4a0942bbf6d18c))
* **models:** support 2048-dimension embedding models (AYC-2448) ([#2800](https://github.com/ayunis-core/ayunis-core/issues/2800)) ([e36e972](https://github.com/ayunis-core/ayunis-core/commit/e36e9720b67d175438e98d82d0aeefa7d419cd70))
* **retrievers:** select the ocr provider and add ayunis ocr (AYC-2452) ([#2842](https://github.com/ayunis-core/ayunis-core/issues/2842)) ([294615b](https://github.com/ayunis-core/ayunis-core/commit/294615bd49ab6b4dbaad235b760cf21f287d591d))
* **trials:** limit trials by credits and keep free models usable (AYC-2514) ([#2862](https://github.com/ayunis-core/ayunis-core/issues/2862)) ([1947a57](https://github.com/ayunis-core/ayunis-core/commit/1947a57141f3e9826096a78b91ee22a03c449c46))


### Bug Fixes

* **models:** let admins remove a permitted model that became unavailable (AYC-2518) ([#2867](https://github.com/ayunis-core/ayunis-core/issues/2867)) ([66d31ab](https://github.com/ayunis-core/ayunis-core/commit/66d31abe5604d70cc2c351801c2ccf7fce07f629))
* **models:** stop prompt caching for claude and azure (AYC-2519) ([#2868](https://github.com/ayunis-core/ayunis-core/issues/2868)) ([f118669](https://github.com/ayunis-core/ayunis-core/commit/f11866990852ce5a2522999fff4628a399b0a430))


### Documentation

* **agents:** sync agent files from agentfiles (AYC-000) ([#2865](https://github.com/ayunis-core/ayunis-core/issues/2865)) ([89fe095](https://github.com/ayunis-core/ayunis-core/commit/89fe09507dbd0fd67ce4f17a712eafe596d3dddf))
* **agents:** sync finish-pr and bugbot-triage fixes from agentfiles (AYC-000) ([#2866](https://github.com/ayunis-core/ayunis-core/issues/2866)) ([8948678](https://github.com/ayunis-core/ayunis-core/commit/8948678fe43c54b4aa9aa8f1c87af90bb18b8407))


### Miscellaneous

* **anonymize:** upgrade transformers to 5.10.4 for security advisories (AYC-000) ([#2852](https://github.com/ayunis-core/ayunis-core/issues/2852)) ([57a6d4b](https://github.com/ayunis-core/ayunis-core/commit/57a6d4bb84669df4e0fb72ee029132659d91b0b8))

## [2.97.0](https://github.com/ayunis-core/ayunis-core/compare/v2.96.0...v2.97.0) (2026-12-11)


### Features

* **routines:** let Ayunis Core improve a routine's task (AYC-2091) ([#2550](https://github.com/ayunis-core/ayunis-core/issues/2550)) ([8cf52b6](https://github.com/ayunis-core/ayunis-core/commit/8cf52b686cedf45c614a33a5d44042ef21541171))
* **usage:** anonymise usage of deleted organizations instead of deleting it (AYC-2494) ([#2843](https://github.com/ayunis-core/ayunis-core/issues/2843)) ([e13580e](https://github.com/ayunis-core/ayunis-core/commit/e13580e5039302ee96280036378fae101fa3f5cf))


### Bug Fixes

* **usage:** run the anonymise usage migration without the statement timeout (AYC-2497) ([#2849](https://github.com/ayunis-core/ayunis-core/issues/2849)) ([842417c](https://github.com/ayunis-core/ayunis-core/commit/842417c30a58d8c2ff1baefb9dc1198607e1046e))
* **usage:** run the usage migrations without the statement timeout (AYC-2497) ([#2847](https://github.com/ayunis-core/ayunis-core/issues/2847)) ([5ec9702](https://github.com/ayunis-core/ayunis-core/commit/5ec97025f95673a844a5e8a4211aec161ec3a0e7))

## [2.96.0](https://github.com/ayunis-core/ayunis-core/compare/v2.95.1...v2.96.0) (2026-12-11)


### Features

* **chat:** edit previously sent prompts (AYC-2191) ([#2620](https://github.com/ayunis-core/ayunis-core/issues/2620)) ([58e8e47](https://github.com/ayunis-core/ayunis-core/commit/58e8e47e6ca13ebe2054f727e32630315b3d7c74))
* **onboarding:** replace the welcome video (AYC-2454) ([#2822](https://github.com/ayunis-core/ayunis-core/issues/2822)) ([8c8cf3b](https://github.com/ayunis-core/ayunis-core/commit/8c8cf3ba5b37b3ce2e251893bf975f3ae44d1edb))
* **onboarding:** suggest marketplace skills after the first skill (AYC-2482) ([#2821](https://github.com/ayunis-core/ayunis-core/issues/2821)) ([ede112e](https://github.com/ayunis-core/ayunis-core/commit/ede112e96dd4c770e9d6412c113097da86de0dc0))
* **routines:** remove routines and notifications feature flag (AYC-2232) ([#2653](https://github.com/ayunis-core/ayunis-core/issues/2653)) ([938d845](https://github.com/ayunis-core/ayunis-core/commit/938d845a1733b46d8e2c9e496f46c7911b7e07ac))
* **settings:** default the colour mode to the system setting (AYC-2366) ([#2782](https://github.com/ayunis-core/ayunis-core/issues/2782)) ([90fdf2c](https://github.com/ayunis-core/ayunis-core/commit/90fdf2c74098de9f411a4904c4678399ab7f962c))
* **usage:** bill recordings and document processing as usage categories (AYC-2328) ([#2731](https://github.com/ayunis-core/ayunis-core/issues/2731)) ([ca54847](https://github.com/ayunis-core/ayunis-core/commit/ca54847becab4f95b1e944e956ac2f7c7988f7bc))


### Bug Fixes

* **auth:** keep the focus ring of login fields uncut (AYC-2374) ([#2756](https://github.com/ayunis-core/ayunis-core/issues/2756)) ([4a271d0](https://github.com/ayunis-core/ayunis-core/commit/4a271d0967288b9c9c9d16131d2d53e56da3fe9f))
* **ci:** diff merge groups against main, not the entry ahead (AYC-000) ([#2833](https://github.com/ayunis-core/ayunis-core/issues/2833)) ([2a1311e](https://github.com/ayunis-core/ayunis-core/commit/2a1311e915a6e16b7ba6dd32702497471e30be15))
* **ci:** harden the apt installer and cover it in path checks (AYC-000) ([#2837](https://github.com/ayunis-core/ayunis-core/issues/2837)) ([96ac960](https://github.com/ayunis-core/ayunis-core/commit/96ac960b383766cebb43d8bf64b2b3ec2e2d0385))
* **credit-limits:** reject monthly credit limits the column cannot store (AYC-1805) ([#2794](https://github.com/ayunis-core/ayunis-core/issues/2794)) ([736d773](https://github.com/ayunis-core/ayunis-core/commit/736d773d9269a1f3fe3bb61a198a06cbecbe5248))


### Performance Improvements

* **sources:** delete uploaded files once they are processed (AYC-2480) ([#2820](https://github.com/ayunis-core/ayunis-core/issues/2820)) ([98df9f0](https://github.com/ayunis-core/ayunis-core/commit/98df9f041179b160ad21981d05d21d5b7f592b2f))


### Documentation

* **agents:** sync merge-queue and static-checks docs from agentfiles (AYC-000) ([#2832](https://github.com/ayunis-core/ayunis-core/issues/2832)) ([c686de2](https://github.com/ayunis-core/ayunis-core/commit/c686de256d3044ded80ea51d9fcad62815b0e1ec))
* **skills:** fix-schema-drift — fetch the schema from this checkout's slot (AYC-000) ([#2722](https://github.com/ayunis-core/ayunis-core/issues/2722)) ([7bed28d](https://github.com/ayunis-core/ayunis-core/commit/7bed28df0de83517fe97b88fb80eb0a7f0fc5869))
* **skills:** sync one-push-per-round CI rules from agentfiles (AYC-000) ([#2823](https://github.com/ayunis-core/ayunis-core/issues/2823)) ([2a7ff85](https://github.com/ayunis-core/ayunis-core/commit/2a7ff858a7c9dd83b724a360f505d36e89364037))
* **skills:** sync stack merge and stack-scope notes from agentfiles (AYC-000) ([#2838](https://github.com/ayunis-core/ayunis-core/issues/2838)) ([ddfa6c3](https://github.com/ayunis-core/ayunis-core/commit/ddfa6c3d9bce83cce2ed82c972c30007f024edc0))


### CI/CD

* **e2e:** run the browser suite in the merge queue instead of on every push (AYC-000) ([#2827](https://github.com/ayunis-core/ayunis-core/issues/2827)) ([a3806f5](https://github.com/ayunis-core/ayunis-core/commit/a3806f53ef04cef97f3c9c981e91e91d426f0b0b))
* **e2e:** split the browser suite into four shards (AYC-000) ([#2831](https://github.com/ayunis-core/ayunis-core/issues/2831)) ([71bdd81](https://github.com/ayunis-core/ayunis-core/commit/71bdd815d4b00f4dc9dd017769fc50ba1cad3360))
* install apt packages from a cached archive (AYC-000) ([#2834](https://github.com/ayunis-core/ayunis-core/issues/2834)) ([ca65387](https://github.com/ayunis-core/ayunis-core/commit/ca65387185c349b788e6a83855dafe8d8f8beedf))
* merge per-check workflows into one static checks job (AYC-000) ([#2826](https://github.com/ayunis-core/ayunis-core/issues/2826)) ([1ad8710](https://github.com/ayunis-core/ayunis-core/commit/1ad871004fa479f5399f1a35917a0f01112329d5))
* test the top of each stack on push and everything in the merge queue (AYC-000) ([#2835](https://github.com/ayunis-core/ayunis-core/issues/2835)) ([2892cd2](https://github.com/ayunis-core/ayunis-core/commit/2892cd206e1cdbcbc2053af15cefef2460562dd9))

## [2.95.1](https://github.com/ayunis-core/ayunis-core/compare/v2.95.0...v2.95.1) (2026-12-10)


### Bug Fixes

* **i18n:** rename memory to "Gedächtnis" and preferences to "Präferenzen" (AYC-2456) ([#2799](https://github.com/ayunis-core/ayunis-core/issues/2799)) ([239a00b](https://github.com/ayunis-core/ayunis-core/commit/239a00b61d71189e7defff332c3f0ec46471a59e))

## [2.95.0](https://github.com/ayunis-core/ayunis-core/compare/v2.94.0...v2.95.0) (2026-12-09)


### Features

* **anonymize:** make the text window size configurable (AYC-2412) ([#2792](https://github.com/ayunis-core/ayunis-core/issues/2792)) ([fc8c2c3](https://github.com/ayunis-core/ayunis-core/commit/fc8c2c35f91eabe970028d0ad3fecac411725ef9))
* **chat:** compact long chats instead of warning about them (AYC-1875) ([#2651](https://github.com/ayunis-core/ayunis-core/issues/2651)) ([fb737cd](https://github.com/ayunis-core/ayunis-core/commit/fb737cd3e193c73ae629203ec8635e267eb20b41))


### Bug Fixes

* **anonymize:** stop filler lines and unbroken strings from stalling analysis (AYC-2411) ([#2791](https://github.com/ayunis-core/ayunis-core/issues/2791)) ([9e2469e](https://github.com/ayunis-core/ayunis-core/commit/9e2469ec25c49f474839b6a8e710cca927fa710d))
* **api-keys:** return 503 when api-key validation loses database access (AYC-2350) ([#2747](https://github.com/ayunis-core/ayunis-core/issues/2747)) ([1b0eec7](https://github.com/ayunis-core/ayunis-core/commit/1b0eec795fbe451762a132a959426128713449c5))
* **inference:** classify truncated provider streams as connection failures (AYC-2004) ([#2793](https://github.com/ayunis-core/ayunis-core/issues/2793)) ([25692cf](https://github.com/ayunis-core/ayunis-core/commit/25692cfc39026aed94e630ec5a08d801e242a593))
* **observability:** keep disconnected chat streams out of web latency (AYC-2349) ([#2748](https://github.com/ayunis-core/ayunis-core/issues/2748)) ([d282f63](https://github.com/ayunis-core/ayunis-core/commit/d282f6345e848afb7b8c43f33940a6e13b273074))
* **recordings:** keep a transcript segment that ends before it starts (AYC-2399) ([#2785](https://github.com/ayunis-core/ayunis-core/issues/2785)) ([5ded3e5](https://github.com/ayunis-core/ayunis-core/commit/5ded3e57a278134abef012d7847ea874ed7c37d1))
* **sources:** tell users when a pdf image is too large for ocr (AYC-2005) ([#2788](https://github.com/ayunis-core/ayunis-core/issues/2788)) ([52b42ff](https://github.com/ayunis-core/ayunis-core/commit/52b42ff0159753abfe368174d5a7c6a59588aff3))
* **threads:** return 503 when a thread read loses database access (AYC-1825) ([#2789](https://github.com/ayunis-core/ayunis-core/issues/2789)) ([7885930](https://github.com/ayunis-core/ayunis-core/commit/7885930f1b635fa96d541f27e84b5be17d5c9bc8))
* **ui:** guard deferred dialog cleanup when document body is unavailable (AYC-1664) ([#2787](https://github.com/ayunis-core/ayunis-core/issues/2787)) ([1cc97cf](https://github.com/ayunis-core/ayunis-core/commit/1cc97cf43e5c6dae15003d41332095105f332a81))

## [2.94.0](https://github.com/ayunis-core/ayunis-core/compare/v2.93.0...v2.94.0) (2026-12-08)


### Features

* **onboarding:** welcome new users and guide them through a first chat that saves their profile (AYC-2366) ([#2759](https://github.com/ayunis-core/ayunis-core/issues/2759)) ([3a258a9](https://github.com/ayunis-core/ayunis-core/commit/3a258a9d38a37b352f3cea55655e9c0a519c132d))


### Bug Fixes

* **anonymize:** analyse short texts on their own slot (AYC-1786) ([#2769](https://github.com/ayunis-core/ayunis-core/issues/2769)) ([ab62ae8](https://github.com/ayunis-core/ayunis-core/commit/ab62ae81e7610ebf0ea42c9838d9ab1ddbcd4d88))
* **api:** stop reporting undecodable client request bodies as incidents (AYC-2245) ([#2669](https://github.com/ayunis-core/ayunis-core/issues/2669)) ([38e1276](https://github.com/ayunis-core/ayunis-core/commit/38e127633301c8a1daeed52047a6a28884a205b0))
* **artifacts:** upgrade tiptap so enter over a multi-block selection stops throwing (AYC-1619) ([#2774](https://github.com/ayunis-core/ayunis-core/issues/2774)) ([f1c1038](https://github.com/ayunis-core/ayunis-core/commit/f1c1038a21e220656fe6d90053404d20a3bb353e))
* **errors:** declare pg types for the filter http spec (AYC-2201) ([#2784](https://github.com/ayunis-core/ayunis-core/issues/2784)) ([5d22b00](https://github.com/ayunis-core/ayunis-core/commit/5d22b00ff3b06dc7dfd86bd86799f8ec2efdd58f))
* **errors:** return 503 for postgres connectivity failures at every http boundary (AYC-2201) ([#2775](https://github.com/ayunis-core/ayunis-core/issues/2775)) ([44e91fa](https://github.com/ayunis-core/ayunis-core/commit/44e91fa3e160af1ebe5f2f1dc6120c45aed3857d))
* **frontend:** polyfill findLast for the rich text editor (AYC-2314) ([#2721](https://github.com/ayunis-core/ayunis-core/issues/2721)) ([320ee40](https://github.com/ayunis-core/ayunis-core/commit/320ee40c1581b7724f7eeb4d8e8eaa866a3b2166))
* **inference:** classify a statusless api_error as a provider server fault (AYC-1420) ([#2778](https://github.com/ayunis-core/ayunis-core/issues/2778)) ([9124d04](https://github.com/ayunis-core/ayunis-core/commit/9124d041ed508d0b8c22aef1b5c909247648cf7f))
* **knowledge-base-sync:** store synced files whose name exceeds a storage key segment (AYC-2264) ([#2766](https://github.com/ayunis-core/ayunis-core/issues/2766)) ([21536b0](https://github.com/ayunis-core/ayunis-core/commit/21536b0f21074c262481e2611630518700255376))
* **logger:** log errors the agent runtime froze (AYC-2381) ([#2776](https://github.com/ayunis-core/ayunis-core/issues/2776)) ([6d3afba](https://github.com/ayunis-core/ayunis-core/commit/6d3afbad16c6941bf57124d8e6790fe4a4213495))
* **mcp:** return a typed client error when OAuth metadata is missing (AYC-1965) ([#2772](https://github.com/ayunis-core/ayunis-core/issues/2772)) ([98878a4](https://github.com/ayunis-core/ayunis-core/commit/98878a4ff3d2ec4de23358240d9795b3dcdabc7f))
* **mcp:** stop reporting failed connection checks during integration setup (AYC-2380) ([#2773](https://github.com/ayunis-core/ayunis-core/issues/2773)) ([cef3161](https://github.com/ayunis-core/ayunis-core/commit/cef31613dd35178f10a2bbd865b109fa09a86653))
* **mcp:** tell users when an integration's server has no OAuth sign-in (AYC-1965) ([#2783](https://github.com/ayunis-core/ayunis-core/issues/2783)) ([2f7f53e](https://github.com/ayunis-core/ayunis-core/commit/2f7f53ef46c0adf0a6b40fe17afa85071566b510))
* **mistral:** classify a non-chunk stream event as a provider server fault (AYC-2112) ([#2762](https://github.com/ayunis-core/ayunis-core/issues/2762)) ([bc615fb](https://github.com/ayunis-core/ayunis-core/commit/bc615fb80a92235468f49459cfebd6840a3fd392))
* **observability:** drop safari extension errors with masked webkit frames (AYC-1788) ([#2777](https://github.com/ayunis-core/ayunis-core/issues/2777)) ([77b3ee9](https://github.com/ayunis-core/ayunis-core/commit/77b3ee9db479336a500c87a39c7c31f1280bbc9f))
* **observability:** stop reporting bullmq delayed and waiting-children signals as errors (AYC-2310) ([#2767](https://github.com/ayunis-core/ayunis-core/issues/2767)) ([b01a347](https://github.com/ayunis-core/ayunis-core/commit/b01a3471b4fc8f701aa487124ab4e5b9062aa6dd))
* **observability:** stop reporting expected loader responses from the router error page (AYC-2378) ([#2765](https://github.com/ayunis-core/ayunis-core/issues/2765)) ([0f9242f](https://github.com/ayunis-core/ayunis-core/commit/0f9242fb2993f52734deb3e3dcb7cc98c768f14f))
* **provider-openai:** classify StackIT input-length rejections as context length exceeded (AYC-2382) ([#2779](https://github.com/ayunis-core/ayunis-core/issues/2779)) ([f85e89f](https://github.com/ayunis-core/ayunis-core/commit/f85e89fed266176e143412c3ade3e2c7cebfcdd5))
* **retrievers:** read a timed-out ocr batch page by page instead of sending it again (AYC-2063) ([#2781](https://github.com/ayunis-core/ayunis-core/issues/2781)) ([b3809e5](https://github.com/ayunis-core/ayunis-core/commit/b3809e57f10b810c35d021a3cac49e61cd4e51c8))
* **routines:** show the routine edit widget when the model sends an empty schedule (AYC-2377) ([#2761](https://github.com/ayunis-core/ayunis-core/issues/2761)) ([390dd7b](https://github.com/ayunis-core/ayunis-core/commit/390dd7b61b14a81fbf4d034240914a212d17d6a6))
* **sources:** drop NUL characters from extracted table text before storing it (AYC-1663) ([#2771](https://github.com/ayunis-core/ayunis-core/issues/2771)) ([efd5e07](https://github.com/ayunis-core/ayunis-core/commit/efd5e07763be06a7c234bfdbd3f5266592111551))
* **sources:** store the chunks of very large documents in batches (AYC-1964) ([#2770](https://github.com/ayunis-core/ayunis-core/issues/2770)) ([6fab30b](https://github.com/ayunis-core/ayunis-core/commit/6fab30b00413dc51c148d0d6a82cfb3d131f7f5d))


### CI/CD

* **dependabot:** run the codeowners cleanup on pull_request (AYC-000) ([#2763](https://github.com/ayunis-core/ayunis-core/issues/2763)) ([c56abc6](https://github.com/ayunis-core/ayunis-core/commit/c56abc66e3773b435f90e39a6cec19e0b2b866a5))
* **sbom:** publish a repository-wide sbom with every release (AYC-000) ([#2780](https://github.com/ayunis-core/ayunis-core/issues/2780)) ([6339d7a](https://github.com/ayunis-core/ayunis-core/commit/6339d7a9777bf62812e9f1acbcb09f92b4531a74))

## [2.93.0](https://github.com/ayunis-core/ayunis-core/compare/v2.92.0...v2.93.0) (2026-12-07)


### Features

* **models:** keep API model IDs stable with catalog aliases (AYC-1705) ([#2290](https://github.com/ayunis-core/ayunis-core/issues/2290)) ([1f0aa53](https://github.com/ayunis-core/ayunis-core/commit/1f0aa53523a02120895f3a7d76efefcaa67e0041))
* **permissions:** rename share permissions to manage team and org ones and keep org management from users by default (AYC-2354) ([#2746](https://github.com/ayunis-core/ayunis-core/issues/2746)) ([e2e00b8](https://github.com/ayunis-core/ayunis-core/commit/e2e00b89ad27053839567aebe291bce3a284307e))


### Bug Fixes

* **anonymize:** read the bundled public suffix list instead of downloading it (AYC-2373) ([#2755](https://github.com/ayunis-core/ayunis-core/issues/2755)) ([2c2c618](https://github.com/ayunis-core/ayunis-core/commit/2c2c61864bbff3522d82802fc0a8ae1aac4391e0))
* **anonymize:** trust the current CA bundle and stay offline from Hugging Face (AYC-1457) ([#2752](https://github.com/ayunis-core/ayunis-core/issues/2752)) ([cec304a](https://github.com/ayunis-core/ayunis-core/commit/cec304a40757559cef4ae0ad449c85ec1a756484))
* **models:** let super admins clear a catalog model's price (AYC-2338) ([#2743](https://github.com/ayunis-core/ayunis-core/issues/2743)) ([ed12974](https://github.com/ayunis-core/ayunis-core/commit/ed12974435c354287740fae8c99f7abfcca406d1))


### Performance Improvements

* **retrievers:** hold only page digests and followable links during a sync crawl (AYC-2359) ([#2757](https://github.com/ayunis-core/ayunis-core/issues/2757)) ([f88e3c3](https://github.com/ayunis-core/ayunis-core/commit/f88e3c36df969c8501146c5590ffa0f2fe138971))


### Tests

* **models:** fix backend specs broken by concurrently merged changes (AYC-000) ([#2751](https://github.com/ayunis-core/ayunis-core/issues/2751)) ([a02d984](https://github.com/ayunis-core/ayunis-core/commit/a02d98452b413e3ce7ffc4c01d635f08ff0f8623))


### Miscellaneous

* **process:** log the heap after each major collection (AYC-2363) ([#2760](https://github.com/ayunis-core/ayunis-core/issues/2760)) ([b9dc88b](https://github.com/ayunis-core/ayunis-core/commit/b9dc88b2c085e9c515ff7554b43c3e9a98464603))
* **retrievers:** log the http status and totals of sync crawls (AYC-2358) ([#2753](https://github.com/ayunis-core/ayunis-core/issues/2753)) ([7623c84](https://github.com/ayunis-core/ayunis-core/commit/7623c849281c9bf0d0a8de26e53f8fb1875975d8))
* **seed:** seed an anonymous-only org and a team-override org (AYC-1841) ([#2710](https://github.com/ayunis-core/ayunis-core/issues/2710)) ([d1c87df](https://github.com/ayunis-core/ayunis-core/commit/d1c87dfc6e4a457a01eafc09d8fbc4824752f9b0))

## [2.92.0](https://github.com/ayunis-core/ayunis-core/compare/v2.91.0...v2.92.0) (2026-12-06)


### Features

* **chats:** move the chats search above the list and add a workspace filter (AYC-2346) ([#2737](https://github.com/ayunis-core/ayunis-core/issues/2737)) ([63b3756](https://github.com/ayunis-core/ayunis-core/commit/63b3756ec4871d5d69c4c1c414a36c2d5759e6ec))
* **oparl:** let super admins ingest council information systems before release (AYC-2292) ([#2703](https://github.com/ayunis-core/ayunis-core/issues/2703)) ([3ac816e](https://github.com/ayunis-core/ayunis-core/commit/3ac816e271801c93821e40c08780e5e0feeb625c))
* **recordings:** create recordings from a dropped audio file with an optional, ai-generated name (AYC-2283) ([#2699](https://github.com/ayunis-core/ayunis-core/issues/2699)) ([1821a04](https://github.com/ayunis-core/ayunis-core/commit/1821a048b8584077d4f750c8fc26053d15bd1f61))
* **recordings:** give Besprechungen a notebook icon, a help link and a place below routines (AYC-2347) ([#2738](https://github.com/ayunis-core/ayunis-core/issues/2738)) ([ffbf035](https://github.com/ayunis-core/ayunis-core/commit/ffbf03586189afd65ef65241d439af85a107c9fc))
* **recordings:** list recordings as one timeline with search and owner filter (AYC-2345) ([#2736](https://github.com/ayunis-core/ayunis-core/issues/2736)) ([09144ad](https://github.com/ayunis-core/ayunis-core/commit/09144ad7c2ca78e8ae00f7c854a6717ff5e16c42))
* **recordings:** suggest speaker names from the recording (AYC-2286) ([#2698](https://github.com/ayunis-core/ayunis-core/issues/2698)) ([1cc590e](https://github.com/ayunis-core/ayunis-core/commit/1cc590e8d08c413aa28949060d31bf901ad2b7e6))
* **shares:** remove skill and knowledge-base sharing and existing shares (AYC-1643) ([#2287](https://github.com/ayunis-core/ayunis-core/issues/2287)) ([fc038ed](https://github.com/ayunis-core/ayunis-core/commit/fc038ed7917092264860558bbf7d9501710db28b))
* **skills:** choose who receives a skill installed from the marketplace (AYC-1139) ([#2702](https://github.com/ayunis-core/ayunis-core/issues/2702)) ([a502a30](https://github.com/ayunis-core/ayunis-core/commit/a502a300cb4a56d10c890a83eab60381ce605ecc))
* **sso:** delete zitadel broker identities with their core users and orgs (AYC-1511) ([#2312](https://github.com/ayunis-core/ayunis-core/issues/2312)) ([54807b5](https://github.com/ayunis-core/ayunis-core/commit/54807b55f6bba1761dbc72ad62d08d2ee39cb1a6))


### Bug Fixes

* **anonymization:** hide categories nothing detects in the admin settings (AYC-1970) ([#2707](https://github.com/ayunis-core/ayunis-core/issues/2707)) ([57e900f](https://github.com/ayunis-core/ayunis-core/commit/57e900fb96326ffc70c935822784e620f2fc1696))
* **anonymization:** stop masking organizations, places and generic dates (AYC-1970) ([#2706](https://github.com/ayunis-core/ayunis-core/issues/2706)) ([0099b0c](https://github.com/ayunis-core/ayunis-core/commit/0099b0cc6476912bb71fafd81ec10cc7c1e9af79))
* **recordings:** keep speaker names out of the summary (AYC-2285) ([#2701](https://github.com/ayunis-core/ayunis-core/issues/2701)) ([807c8c1](https://github.com/ayunis-core/ayunis-core/commit/807c8c1fa9db07015cb63397ce643db77d8b3b14))


### Code Refactoring

* **documents:** extract document defaults and word/pdf export into a documents module (AYC-2240) ([#2700](https://github.com/ayunis-core/ayunis-core/issues/2700)) ([0fc644f](https://github.com/ayunis-core/ayunis-core/commit/0fc644f7536b56d7f01e725c66fe645bd87ebdec))
* **models:** decouple the models module from chat modules (AYC-2304) ([#2715](https://github.com/ayunis-core/ayunis-core/issues/2715)) ([37525f3](https://github.com/ayunis-core/ayunis-core/commit/37525f36b2371927da75e5340fd00fa3cdb7c519))
* **ownership:** move skill, knowledge-base and recording access onto the shared owner model (AYC-1780) ([#2690](https://github.com/ayunis-core/ayunis-core/issues/2690)) ([7e3ac89](https://github.com/ayunis-core/ayunis-core/commit/7e3ac89613c0b7ac8e299dd8f8d7abccd2801a04))
* **sources:** remove the unused url crawl pipeline (AYC-000) ([#2723](https://github.com/ayunis-core/ayunis-core/issues/2723)) ([09cf255](https://github.com/ayunis-core/ayunis-core/commit/09cf255021c73bfbf54982955b2350c5f6abd439))


### Miscellaneous

* **office-addin:** declare prettier for the pre-commit check (AYC-000) ([#2686](https://github.com/ayunis-core/ayunis-core/issues/2686)) ([f7afccd](https://github.com/ayunis-core/ayunis-core/commit/f7afccd7602fb6c265f9a6ba197e7d343a57d68f))

## [2.91.0](https://github.com/ayunis-core/ayunis-core/compare/v2.90.0...v2.91.0) (2026-12-02)


### Features

* **excel:** let the assistant delete worksheets after confirmation (AYC-2227) ([#2678](https://github.com/ayunis-core/ayunis-core/issues/2678)) ([2c34f25](https://github.com/ayunis-core/ayunis-core/commit/2c34f25dede73df4f138c2cb92d8b8ba7fff85b9))
* **excel:** let the assistant edit worksheets after confirmation (AYC-2228) ([#2677](https://github.com/ayunis-core/ayunis-core/issues/2677)) ([835dcc8](https://github.com/ayunis-core/ayunis-core/commit/835dcc8fac4d903b37dfab4a86e055fea364a7ea))
* **recordings:** name speakers and let the AI find what a person said (AYC-2239) ([#2666](https://github.com/ayunis-core/ayunis-core/issues/2666)) ([80e6845](https://github.com/ayunis-core/ayunis-core/commit/80e6845bac34e018e818d4964f17decabe23d931))


### Bug Fixes

* **excel:** send the microphone permission id expected by office (AYC-2226) ([#2681](https://github.com/ayunis-core/ayunis-core/issues/2681)) ([2c67484](https://github.com/ayunis-core/ayunis-core/commit/2c6748495e6a349281c977a9f284f20a913c44d2))
* **excel:** separate plain-range headings from proposal rows (AYC-2255) ([#2671](https://github.com/ayunis-core/ayunis-core/issues/2671)) ([e41a4c5](https://github.com/ayunis-core/ayunis-core/commit/e41a4c51a96f38b96ff7db03a2de8b076072f1a2))
* **frontend:** report errors caught by the router error page (AYC-000) ([#2684](https://github.com/ayunis-core/ayunis-core/issues/2684)) ([f361d63](https://github.com/ayunis-core/ayunis-core/commit/f361d6357540b7859d4ab6bbe08530ee1d625381))
* **iam:** trim user and invite search terms (AYC-000) ([#2683](https://github.com/ayunis-core/ayunis-core/issues/2683)) ([853170c](https://github.com/ayunis-core/ayunis-core/commit/853170cc94f13658532f785866bababa92db8d94))
* **office-add-ins:** follow the request language in chat (AYC-2217) ([#2672](https://github.com/ayunis-core/ayunis-core/issues/2672)) ([3f70d8f](https://github.com/ayunis-core/ayunis-core/commit/3f70d8f43bbb9385eb6e1a6cd56487e6d79488ef))
* **office-add-ins:** request microphone consent for dictation (AYC-2226) ([#2645](https://github.com/ayunis-core/ayunis-core/issues/2645)) ([a31253a](https://github.com/ayunis-core/ayunis-core/commit/a31253ad7822f9f50329d7e390d81355e4956517))
* **office-add-ins:** request microphone consent when the frame blocks capture (AYC-2226) ([#2676](https://github.com/ayunis-core/ayunis-core/issues/2676)) ([1788854](https://github.com/ayunis-core/ayunis-core/commit/1788854d646a4618f408ce9988ee8c79b8aeccad))
* **office-add-ins:** show the app icons at 32px (AYC-000) ([#2674](https://github.com/ayunis-core/ayunis-core/issues/2674)) ([ba525d4](https://github.com/ayunis-core/ayunis-core/commit/ba525d473e37231b5133eb766f26ca1c8e388cb3))
* **office-add-ins:** show the outlook and excel app icons (AYC-000) ([#2670](https://github.com/ayunis-core/ayunis-core/issues/2670)) ([f02d94b](https://github.com/ayunis-core/ayunis-core/commit/f02d94bd71c60cff5c939af4d5a0528f33e5bbb7))
* **office-add-ins:** use the fy26 outlook and excel icons (AYC-000) ([#2673](https://github.com/ayunis-core/ayunis-core/issues/2673)) ([72cf198](https://github.com/ayunis-core/ayunis-core/commit/72cf1983e25bbe826dc8a00cc7a06e4087fabbaf))
* **spreadsheets:** apply only worksheet formulas from spreadsheet proposals (AYC-2260) ([#2682](https://github.com/ayunis-core/ayunis-core/issues/2682)) ([ab73b46](https://github.com/ayunis-core/ayunis-core/commit/ab73b46d7fa732af255114d430a6c281b02531df))
* **theme:** apply the colour mode before first paint (AYC-2241) ([#2663](https://github.com/ayunis-core/ayunis-core/issues/2663)) ([1af37a9](https://github.com/ayunis-core/ayunis-core/commit/1af37a9b50064afa62b0f7ab008db41e7504c479))

## [2.90.0](https://github.com/ayunis-core/ayunis-core/compare/v2.89.0...v2.90.0) (2026-12-01)


### Features

* **knowledge-bases:** keep websites in sync as knowledge base sources (AYC-2037) ([#2501](https://github.com/ayunis-core/ayunis-core/issues/2501)) ([132236c](https://github.com/ayunis-core/ayunis-core/commit/132236c543d44348771fa00c4780e1710ccb65d7))
* **recordings:** chat about a meeting from its detail page (AYC-2194) ([#2654](https://github.com/ayunis-core/ayunis-core/issues/2654)) ([6fd8fd4](https://github.com/ayunis-core/ayunis-core/commit/6fd8fd4367f9392165d09b136315223b1a7d9407))
* **recordings:** download and copy a meeting's summary (AYC-2194) ([#2658](https://github.com/ayunis-core/ayunis-core/issues/2658)) ([73aef0e](https://github.com/ayunis-core/ayunis-core/commit/73aef0e385709630b06bedcc863efa8ce18c9199))
* **recordings:** edit a meeting's summary (AYC-2194) ([#2657](https://github.com/ayunis-core/ayunis-core/issues/2657)) ([18d7f55](https://github.com/ayunis-core/ayunis-core/commit/18d7f551b4e494ded12178b9232087cdc7232786))
* **recordings:** open meeting detail on the summary tab (AYC-2194) ([#2652](https://github.com/ayunis-core/ayunis-core/issues/2652)) ([18b936f](https://github.com/ayunis-core/ayunis-core/commit/18b936fddbb697857234161f1c6a5bdf9e09ba4a))
* **recordings:** search the transcript of a meeting (AYC-2194) ([#2656](https://github.com/ayunis-core/ayunis-core/issues/2656)) ([90cb2b5](https://github.com/ayunis-core/ayunis-core/commit/90cb2b573b0a0933f35989fd0efebd33a4c00371))
* **release-notes:** embed vimeo and supercut videos (AYC-2188) ([#2618](https://github.com/ayunis-core/ayunis-core/issues/2618)) ([23d3897](https://github.com/ayunis-core/ayunis-core/commit/23d3897af1734ac7ffe7a985ece8f2b5981eba6b))
* **runs:** let outlook and excel chats use the user's past chats (AYC-2185) ([#2631](https://github.com/ayunis-core/ayunis-core/issues/2631)) ([3204852](https://github.com/ayunis-core/ayunis-core/commit/320485233d92374e62c877ba681c82795c074825))


### Bug Fixes

* **excel:** add toolbar tooltips (AYC-2222) ([#2642](https://github.com/ayunis-core/ayunis-core/issues/2642)) ([f970651](https://github.com/ayunis-core/ayunis-core/commit/f9706510e9e7756c7d27c6be58aaa753baffe5c0))
* **excel:** default open-file summaries to the active worksheet (AYC-2215) ([#2634](https://github.com/ayunis-core/ayunis-core/issues/2634)) ([433168d](https://github.com/ayunis-core/ayunis-core/commit/433168ddcde7d7ddb88f14507d7da7f542b7395d))
* **excel:** preserve Boolean cells during source apply (AYC-2219) ([#2635](https://github.com/ayunis-core/ayunis-core/issues/2635)) ([b97347a](https://github.com/ayunis-core/ayunis-core/commit/b97347ac51946101a7189e54e080ccc84e5a2978))
* **excel:** reject mixed dynamic-array spills before source apply (AYC-2197) ([#2630](https://github.com/ayunis-core/ayunis-core/issues/2630)) ([ef58a30](https://github.com/ayunis-core/ayunis-core/commit/ef58a30ab1eeaf222108fcf2b81f071049e809e4))
* **excel:** remove static workbook target label (AYC-2220) ([#2636](https://github.com/ayunis-core/ayunis-core/issues/2636)) ([bd0ddc0](https://github.com/ayunis-core/ayunis-core/commit/bd0ddc0255f132108d90f6fa226bdfaa63f7236a))
* **excel:** separate table headers from source rows (AYC-2221) ([#2641](https://github.com/ayunis-core/ayunis-core/issues/2641)) ([0b9eaa6](https://github.com/ayunis-core/ayunis-core/commit/0b9eaa65fee40ea387b3429bbe6260356f7220c2))
* **excel:** show changed cells before source apply (AYC-2218) ([#2637](https://github.com/ayunis-core/ayunis-core/issues/2637)) ([1283f64](https://github.com/ayunis-core/ayunis-core/commit/1283f6468a10c80875220ca4f6d92b5b01b28a0e))
* **office-add-ins:** lay out add-in cards as full-width rows (AYC-000) ([#2629](https://github.com/ayunis-core/ayunis-core/issues/2629)) ([b67e2c0](https://github.com/ayunis-core/ayunis-core/commit/b67e2c027020817f54bd25520905180c0bf66faa))
* **office-add-ins:** stack add-in card content and inline the download (AYC-000) ([#2632](https://github.com/ayunis-core/ayunis-core/issues/2632)) ([d34b3f4](https://github.com/ayunis-core/ayunis-core/commit/d34b3f4ab47694f166980278f31dfdf8882eb187))
* **runs:** keep requests within provider image-count limits (AYC-2200) ([#2628](https://github.com/ayunis-core/ayunis-core/issues/2628)) ([8bb360c](https://github.com/ayunis-core/ayunis-core/commit/8bb360ccb333f3d8d7363f8387c1a568ad58e008))


### Miscellaneous

* **deps:** bump cross-spawn to 7.1.2 for GHSA-ghv9-86vm-4v8m (AYC-2224) ([#2640](https://github.com/ayunis-core/ayunis-core/issues/2640)) ([f966f09](https://github.com/ayunis-core/ayunis-core/commit/f966f0973bb7a554717212187b1ad29b35f9d69d))

## [2.89.0](https://github.com/ayunis-core/ayunis-core/compare/v2.88.0...v2.89.0) (2026-11-30)


### Features

* **advent-calendar:** redesign the calendar in ayunis lavender (AYC-2156) ([#2624](https://github.com/ayunis-core/ayunis-core/issues/2624)) ([520b7c5](https://github.com/ayunis-core/ayunis-core/commit/520b7c518f2ec0fcf8365739232a4a4d7cfe832a))

## [2.88.0](https://github.com/ayunis-core/ayunis-core/compare/v2.87.0...v2.88.0) (2026-11-29)


### Features

* **advent-calendar:** add advent calendar page and sidebar entry (AYC-2155) ([#2591](https://github.com/ayunis-core/ayunis-core/issues/2591)) ([90009f7](https://github.com/ayunis-core/ayunis-core/commit/90009f7f801e365f5e60311c969404ed46bfe55a))
* **advent-calendar:** add snow, lights, countdowns and sparkles (AYC-2156) ([#2593](https://github.com/ayunis-core/ayunis-core/issues/2593)) ([ff0a20f](https://github.com/ayunis-core/ayunis-core/commit/ff0a20f9ee46bed7b0c9ea9af6c3b034b5c8d7dc))
* **advent-calendar:** add today's door card to the new chat page (AYC-2157) ([#2592](https://github.com/ayunis-core/ayunis-core/issues/2592)) ([3d80e48](https://github.com/ayunis-core/ayunis-core/commit/3d80e4868e8d11b53558f882423b70889d1b6ed7))
* **chat:** render every chat surface from one ChatConfig (AYC-2169) ([#2603](https://github.com/ayunis-core/ayunis-core/issues/2603)) ([def5424](https://github.com/ayunis-core/ayunis-core/commit/def5424c654ecc46fb4465f6263ff21743207f87))
* **settings:** add system option to the colour mode (AYC-2183) ([#2605](https://github.com/ayunis-core/ayunis-core/issues/2605)) ([6f3e482](https://github.com/ayunis-core/ayunis-core/commit/6f3e482bf4d55ded2c48abe2cb6c9c76ff9e5ba4))


### Code Refactoring

* **chat:** structure the chat package like the frontend (AYC-2182) ([#2606](https://github.com/ayunis-core/ayunis-core/issues/2606)) ([6685de9](https://github.com/ayunis-core/ayunis-core/commit/6685de91950e165ac1673f40cd4aad4dd316df82))

## [2.87.0](https://github.com/ayunis-core/ayunis-core/compare/v2.86.0...v2.87.0) (2026-11-27)


### Features

* **budget-alerts:** stop sending 50% budget warnings after the 20th (AYC-2170) ([#2595](https://github.com/ayunis-core/ayunis-core/issues/2595)) ([ed428ac](https://github.com/ayunis-core/ayunis-core/commit/ed428ac3924ced4d3ecd01e5fa8ed648d736b8e0))
* **outlook:** remove add-in feature flag (AYC-2141) ([#2581](https://github.com/ayunis-core/ayunis-core/issues/2581)) ([6898c12](https://github.com/ayunis-core/ayunis-core/commit/6898c122106f4a1ac6358851ee826d662599a654))
* **release-notes:** mark all product updates as read (AYC-2161) ([#2589](https://github.com/ayunis-core/ayunis-core/issues/2589)) ([5e9ea55](https://github.com/ayunis-core/ayunis-core/commit/5e9ea5540eaa1fdd287b5c57fc85cfdab97d9a3a))
* **release-notes:** open instant_open product updates in a modal (AYC-2140) ([#2583](https://github.com/ayunis-core/ayunis-core/issues/2583)) ([8c7af80](https://github.com/ayunis-core/ayunis-core/commit/8c7af80452faa9edba5c1f84a39ef657a96fe848))

## [2.86.0](https://github.com/ayunis-core/ayunis-core/compare/v2.85.0...v2.86.0) (2026-11-26)


### Features

* **chat:** share attachment presentation (AYC-2120) ([#2569](https://github.com/ayunis-core/ayunis-core/issues/2569)) ([7e52272](https://github.com/ayunis-core/ayunis-core/commit/7e52272d54aa201a65eeedf18d45f396d0971094))
* **chat:** share canonical new-chat shell (AYC-2118) ([#2567](https://github.com/ayunis-core/ayunis-core/issues/2567)) ([cc755c7](https://github.com/ayunis-core/ayunis-core/commit/cc755c7b1708fbb7596de3265080401b27f1e39c))
* **release-notes:** show product updates under the new-chat input (AYC-2137) ([#2580](https://github.com/ayunis-core/ayunis-core/issues/2580)) ([b7c56a3](https://github.com/ayunis-core/ayunis-core/commit/b7c56a395ec2c92a423d5861f897b8b0dac4a459))


### Code Refactoring

* **chat:** enforce shared conversation boundary (AYC-2119) ([#2576](https://github.com/ayunis-core/ayunis-core/issues/2576)) ([8ef8a85](https://github.com/ayunis-core/ayunis-core/commit/8ef8a85e31a2bba4b5be3a5bee6614820de921ae))
* **chat:** share canonical composer (AYC-2122) ([#2574](https://github.com/ayunis-core/ayunis-core/issues/2574)) ([746bb7f](https://github.com/ayunis-core/ayunis-core/commit/746bb7f6d03edd0c73b9b5059720ca57dd8e7178))
* **chat:** use shared conversation runtime on web (AYC-2117) ([#2563](https://github.com/ayunis-core/ayunis-core/issues/2563)) ([e7414a2](https://github.com/ayunis-core/ayunis-core/commit/e7414a2b3b8155ec49add74edf0c8505d7b69787))


### Miscellaneous

* **chat:** establish parity guardrails (AYC-2121) ([#2560](https://github.com/ayunis-core/ayunis-core/issues/2560)) ([ac7359c](https://github.com/ayunis-core/ayunis-core/commit/ac7359c93edff52885402ac2e865688d66b0d4be))

## [2.85.0](https://github.com/ayunis-core/ayunis-core/compare/v2.84.0...v2.85.0) (2026-11-26)


### Features

* **chat:** show a routine's sent notification as an inline card (AYC-2127) ([#2562](https://github.com/ayunis-core/ayunis-core/issues/2562)) ([bd66bb8](https://github.com/ayunis-core/ayunis-core/commit/bd66bb8d425610653059e7294173c6a69c415a43))
* **empty-state:** suggest marketplace skills and routines on the empty pages (AYC-2134) ([#2572](https://github.com/ayunis-core/ayunis-core/issues/2572)) ([7609738](https://github.com/ayunis-core/ayunis-core/commit/7609738040e5550ffe8a3e6d1fb0c9c1023da48f))
* **favorites:** favorite routines like workspaces (AYC-2129) ([#2565](https://github.com/ayunis-core/ayunis-core/issues/2565)) ([c9cc190](https://github.com/ayunis-core/ayunis-core/commit/c9cc190441c24c4a420b9f04dcb42eef42d1bd59))
* **inbox:** hide read notifications and mark them unread (AYC-2130) ([#2566](https://github.com/ayunis-core/ayunis-core/issues/2566)) ([8815366](https://github.com/ayunis-core/ayunis-core/commit/8815366af2872d00d6d22c048bf0f5cc9860d01d))
* **inbox:** keep split view and add dry-humor empty state (AYC-2136) ([#2578](https://github.com/ayunis-core/ayunis-core/issues/2578)) ([220025a](https://github.com/ayunis-core/ayunis-core/commit/220025a07c3f4ca2ec5fe3f96357a1eaabf418d1))
* **marketplace:** find and install routines from the marketplace (AYC-2085) ([#2545](https://github.com/ayunis-core/ayunis-core/issues/2545)) ([32f2701](https://github.com/ayunis-core/ayunis-core/commit/32f2701cedc85665e174306b8accb08b93afe0b0))
* **models:** show provider flags in every model select (AYC-2111) ([#2556](https://github.com/ayunis-core/ayunis-core/issues/2556)) ([dfd286b](https://github.com/ayunis-core/ayunis-core/commit/dfd286bd863830bae10e70f05672324c9fd27308))
* **oparl:** page, collapse and narrow council search results (AYC-2132) ([#2568](https://github.com/ayunis-core/ayunis-core/issues/2568)) ([bc8a013](https://github.com/ayunis-core/ayunis-core/commit/bc8a01359af5c47cd5c298c7f43698ac5b45af7f))


### Bug Fixes

* **assets:** 404 missing web assets and name the script in parse errors (AYC-2087) ([#2559](https://github.com/ayunis-core/ayunis-core/issues/2559)) ([976a405](https://github.com/ayunis-core/ayunis-core/commit/976a4055027e5202b2c0c87170f3a2bd2a386332))
* **inbox:** rename routine chat button to routine execution (AYC-2128) ([#2561](https://github.com/ayunis-core/ayunis-core/issues/2561)) ([8a91166](https://github.com/ayunis-core/ayunis-core/commit/8a9116687ae83b3c9cd22c3489b369694729fbc4))
* **outlook:** match web model picker hierarchy (AYC-1954) ([#2557](https://github.com/ayunis-core/ayunis-core/issues/2557)) ([42d13c0](https://github.com/ayunis-core/ayunis-core/commit/42d13c0d7eada35d83a231bf4798c9cb4ac88474))
* **qa:** avoid teardown discovery SIGPIPE (AYC-000) ([#2577](https://github.com/ayunis-core/ayunis-core/issues/2577)) ([a977e5c](https://github.com/ayunis-core/ayunis-core/commit/a977e5c7d2d62bcaea07b4f1145b1f396195a3ee))


### Code Refactoring

* **marketplace:** generate the marketplace client from a checked-in openapi document (AYC-2109) ([#2570](https://github.com/ayunis-core/ayunis-core/issues/2570)) ([64746b7](https://github.com/ayunis-core/ayunis-core/commit/64746b753ad97827c497e1066fd601c1a320de99))


### Miscellaneous

* **backend:** recycle jest workers above 512 MB (AYC-000) ([#2355](https://github.com/ayunis-core/ayunis-core/issues/2355)) ([025a230](https://github.com/ayunis-core/ayunis-core/commit/025a23096b82dcea16c6180c402669d677e222d0))
* **seed:** make auto mode available in local fixtures (AYC-1736) ([#2462](https://github.com/ayunis-core/ayunis-core/issues/2462)) ([9181a04](https://github.com/ayunis-core/ayunis-core/commit/9181a04ce479556eca06ecdeb873d49f69409eb6))

## [2.84.0](https://github.com/ayunis-core/ayunis-core/compare/v2.83.1...v2.84.0) (2026-11-25)


### Features

* **oparl:** search and read council data in chat (AYC-2061) ([#2522](https://github.com/ayunis-core/ayunis-core/issues/2522)) ([1284bc2](https://github.com/ayunis-core/ayunis-core/commit/1284bc2ae7e06ec906a129795b4d1734405a3e8c))
* **routines:** run routines in the Auto or Max model mode (AYC-2093) ([#2553](https://github.com/ayunis-core/ayunis-core/issues/2553)) ([fe53422](https://github.com/ayunis-core/ayunis-core/commit/fe5342211f6c13c683c4d031674a70d517ba19c6))
* **routines:** set model and internet access when creating a routine (AYC-2092) ([#2552](https://github.com/ayunis-core/ayunis-core/issues/2552)) ([56b922e](https://github.com/ayunis-core/ayunis-core/commit/56b922e2ff362f24e3886a0c168fa6e17a784b2a))


### Bug Fixes

* **outlook:** preserve the released pane experience (AYC-1956) ([#2554](https://github.com/ayunis-core/ayunis-core/issues/2554)) ([a0e24d4](https://github.com/ayunis-core/ayunis-core/commit/a0e24d4e237ab226cce4fa3bd4b4b49f18d18e16))
* **shutdown:** exit once shutdown hooks finish (AYC-1267) ([#2468](https://github.com/ayunis-core/ayunis-core/issues/2468)) ([8e591fa](https://github.com/ayunis-core/ayunis-core/commit/8e591fa99006c6c95e2f5cc1bc42471ccbbef90e))


### Documentation

* **rag:** add the runbook for the child-chunk search indexes (AYC-2053) ([#2547](https://github.com/ayunis-core/ayunis-core/issues/2547)) ([5c0a431](https://github.com/ayunis-core/ayunis-core/commit/5c0a431eb2bd312d7ae8fc2831285f4a4b715b1d))

## [2.83.1](https://github.com/ayunis-core/ayunis-core/compare/v2.83.0...v2.83.1) (2026-11-24)


### Performance Improvements

* **rag:** search large knowledge bases through hnsw halfvec indexes (AYC-2056) ([#2517](https://github.com/ayunis-core/ayunis-core/issues/2517)) ([a38d440](https://github.com/ayunis-core/ayunis-core/commit/a38d440cc75e60ef14d46cb57c84c3f591c6f88d))

## [2.83.0](https://github.com/ayunis-core/ayunis-core/compare/v2.82.0...v2.83.0) (2026-11-24)


### Features

* **chat:** move any chat to a workspace from the overview and header (AYC-1443) ([#2508](https://github.com/ayunis-core/ayunis-core/issues/2508)) ([4cab54a](https://github.com/ayunis-core/ayunis-core/commit/4cab54a4b108eaf2578d9cf822f9ee878c0f75b0))
* **integrations:** link the outlook add-in setup guide from the admin page (AYC-000) ([#2538](https://github.com/ayunis-core/ayunis-core/issues/2538)) ([e7f4670](https://github.com/ayunis-core/ayunis-core/commit/e7f46709822489b92e90107d6a1d0be064813b50))
* **routines:** let routines run with integrations (AYC-1706) ([#2245](https://github.com/ayunis-core/ayunis-core/issues/2245)) ([58a3c4b](https://github.com/ayunis-core/ayunis-core/commit/58a3c4ba81cf60ee86347c0a33c19b48cc2efa40))
* **routines:** run routines weekly or monthly (AYC-2077) ([#2539](https://github.com/ayunis-core/ayunis-core/issues/2539)) ([2ef6674](https://github.com/ayunis-core/ayunis-core/commit/2ef66748b0ff14f760edb9145e767b6ef59f7e62))
* **routines:** set up routines like skills with a context card and domain-limited internet (AYC-2069) ([#2529](https://github.com/ayunis-core/ayunis-core/issues/2529)) ([c040513](https://github.com/ayunis-core/ayunis-core/commit/c04051372356bd84a4c872e332ab1d1ed2656da7))


### Bug Fixes

* **chat:** cache token counts so chat history is not re-tokenized (AYC-2075) ([#2531](https://github.com/ayunis-core/ayunis-core/issues/2531)) ([aa4e77c](https://github.com/ayunis-core/ayunis-core/commit/aa4e77c030f4ed9a0b41b12cf7532128d777cf1a))
* **ingestion:** base worker readiness on the queues it serves (AYC-2070) ([#2526](https://github.com/ayunis-core/ayunis-core/issues/2526)) ([4834218](https://github.com/ayunis-core/ayunis-core/commit/48342180c6dd1fc0d84ae2a6de4ffaac3836180d))
* **mcp:** fall back to the legacy handshake when negotiation goes unanswered (AYC-1787) ([#2534](https://github.com/ayunis-core/ayunis-core/issues/2534)) ([c9b0bf4](https://github.com/ayunis-core/ayunis-core/commit/c9b0bf4c0fdfb8f0c29a3f9bfbcc9603f663f48e)), closes [#2321](https://github.com/ayunis-core/ayunis-core/issues/2321)
* **models:** block removing the last model of an override team (AYC-1204) ([#2535](https://github.com/ayunis-core/ayunis-core/issues/2535)) ([76eae0b](https://github.com/ayunis-core/ayunis-core/commit/76eae0b10456bae97b598b61cce5ee6c9aa4dc8d))
* **models:** keep createdAt on language model catalog edits (AYC-1959) ([#2532](https://github.com/ayunis-core/ayunis-core/issues/2532)) ([3bfafb1](https://github.com/ayunis-core/ayunis-core/commit/3bfafb11e2a2065adf932da13083fece5d355c7b))


### Code Refactoring

* **api-client:** move the generated client into a workspace package (AYC-1953) ([#2509](https://github.com/ayunis-core/ayunis-core/issues/2509)) ([8b47642](https://github.com/ayunis-core/ayunis-core/commit/8b476423bb3eb61253f476d1e16b8a1750b68fa6))

## [2.82.0](https://github.com/ayunis-core/ayunis-core/compare/v2.81.0...v2.82.0) (2026-11-22)


### Features

* **memory:** confirm before deleting a memory entry (AYC-2014) ([#2464](https://github.com/ayunis-core/ayunis-core/issues/2464)) ([20fe981](https://github.com/ayunis-core/ayunis-core/commit/20fe9819de593c8c2520743d40ece70fb39bfcea))

## [2.81.0](https://github.com/ayunis-core/ayunis-core/compare/v2.80.0...v2.81.0) (2026-11-22)


### Features

* **integrations:** explain integrations when none exist and add them from one menu (AYC-2028) ([#2483](https://github.com/ayunis-core/ayunis-core/issues/2483)) ([b59c7a2](https://github.com/ayunis-core/ayunis-core/commit/b59c7a2fa34978894ea0781a97d0523abe6f7e29))
* **knowledge-bases:** add sharepoint as a synced knowledge base source (AYC-1637) ([#2423](https://github.com/ayunis-core/ayunis-core/issues/2423)) ([ac184aa](https://github.com/ayunis-core/ayunis-core/commit/ac184aac0f59ef0ee1c5f9fc450419457bb6b567))
* **knowledge-bases:** remove all failed documents at once (AYC-1638) ([#2405](https://github.com/ayunis-core/ayunis-core/issues/2405)) ([f100a89](https://github.com/ayunis-core/ayunis-core/commit/f100a89ee703bb5d4950aa1ab6f69bd0f18368ab))
* **outlook:** greet with a time-of-day email joke in the pane (AYC-2030) ([#2489](https://github.com/ayunis-core/ayunis-core/issues/2489)) ([7966510](https://github.com/ayunis-core/ayunis-core/commit/79665102be62cbdad72a0d567b9503a57f1d039c))


### Code Refactoring

* **connectors:** group microsoft 365 into its own provider module (AYC-2029) ([#2487](https://github.com/ayunis-core/ayunis-core/issues/2487)) ([29e13bf](https://github.com/ayunis-core/ayunis-core/commit/29e13bfbfa076ec63a6478e35ac39c0d7fe3ec53))

## [2.80.0](https://github.com/ayunis-core/ayunis-core/compare/v2.79.0...v2.80.0) (2026-11-22)


### Features

* **chat:** lead users into skills and routines from every chat (AYC-2015) ([#2465](https://github.com/ayunis-core/ayunis-core/issues/2465)) ([1a3dfee](https://github.com/ayunis-core/ayunis-core/commit/1a3dfeec4d9ea85c341d5136d9526435a7dd1c9e))
* **onboarding:** explain features on empty pages and guide users in chat (AYC-97) ([#2471](https://github.com/ayunis-core/ayunis-core/issues/2471)) ([d0014a3](https://github.com/ayunis-core/ayunis-core/commit/d0014a38a92aa5ac67ac9d3c2586c2832c515b21))
* **onboarding:** lead onboarding chats into skills (AYC-2016) ([#2466](https://github.com/ayunis-core/ayunis-core/issues/2466)) ([4065fc9](https://github.com/ayunis-core/ayunis-core/commit/4065fc9c429841954c85072dc4efb79a2fea2d01))
* **onboarding:** replace the personalization card with an onboarding chat (AYC-1991) ([#2455](https://github.com/ayunis-core/ayunis-core/issues/2455)) ([46e2204](https://github.com/ayunis-core/ayunis-core/commit/46e2204a3932378c0d25e7dbee669e27a974e27e))
* **outlook:** reply and reply all with the draft from the reading pane (AYC-2027) ([#2485](https://github.com/ayunis-core/ayunis-core/issues/2485)) ([fc5b996](https://github.com/ayunis-core/ayunis-core/commit/fc5b996a1eccce139786071ef353a1f047da7cba))


### Bug Fixes

* **chat:** open created artifacts before the run finishes (AYC-2018) ([#2470](https://github.com/ayunis-core/ayunis-core/issues/2470)) ([f7c72ae](https://github.com/ayunis-core/ayunis-core/commit/f7c72ae16b7910fce21fe7b30237fdf428ba6359))

## [2.79.0](https://github.com/ayunis-core/ayunis-core/compare/v2.78.0...v2.79.0) (2026-11-20)


### Features

* **chat:** keep a message waiting for its files across a reload (AYC-1980) ([#2437](https://github.com/ayunis-core/ayunis-core/issues/2437)) ([07c6133](https://github.com/ayunis-core/ayunis-core/commit/07c6133e32022794129b117211f6b9adc1b213c3))
* **recordings:** call recordings meetings in the ui (AYC-2013) ([#2463](https://github.com/ayunis-core/ayunis-core/issues/2463)) ([5463ee7](https://github.com/ayunis-core/ayunis-core/commit/5463ee765a26e08099b7b5318db3dcdb815206d3))
* **release-notes:** take product updates out of the inbox (AYC-1867) ([#2432](https://github.com/ayunis-core/ayunis-core/issues/2432)) ([67a5628](https://github.com/ayunis-core/ayunis-core/commit/67a56282d8d874874e2d711bdd4cb3bf0c0ca1a0))


### Bug Fixes

* **chat:** improve source citation excerpts (AYC-1715) ([#2457](https://github.com/ayunis-core/ayunis-core/issues/2457)) ([52c6c20](https://github.com/ayunis-core/ayunis-core/commit/52c6c2014af03abbb22906f421b35ced4ee0442a))
* **credit-limits:** format credit values like user usage (AYC-1872) ([#2449](https://github.com/ayunis-core/ayunis-core/issues/2449)) ([df531b1](https://github.com/ayunis-core/ayunis-core/commit/df531b163beaf1ea513d227fef1924d01cb4961b))
* **documents:** apply organization typography to plain Word exports (AYC-2007) ([#2454](https://github.com/ayunis-core/ayunis-core/issues/2454)) ([9637f97](https://github.com/ayunis-core/ayunis-core/commit/9637f9709972097c00c43a5ad4b4b837182e2a8b))
* **mcp:** clear stale personal configuration after disconnect (AYC-1536) ([#2460](https://github.com/ayunis-core/ayunis-core/issues/2460)) ([8fb2bc4](https://github.com/ayunis-core/ayunis-core/commit/8fb2bc4df5c808c47e54a9f0207babf64a2493dd))
* **mcp:** surface personal runtime connection failures (AYC-1536) ([#2362](https://github.com/ayunis-core/ayunis-core/issues/2362)) ([5c73bcb](https://github.com/ayunis-core/ayunis-core/commit/5c73bcbb699c9d18fe08c5f6511bab138f666dfd))
* **outlook:** insert Ayunis draft when Outlook opens a reply (AYC-1975) ([#2461](https://github.com/ayunis-core/ayunis-core/issues/2461)) ([98b55b6](https://github.com/ayunis-core/ayunis-core/commit/98b55b6b6ea2aa834928dfdf1950f5acfbe48d86))
* **outlook:** signal readiness for background reply insertion (AYC-1975) ([#2467](https://github.com/ayunis-core/ayunis-core/issues/2467)) ([ca9c9f5](https://github.com/ayunis-core/ayunis-core/commit/ca9c9f5983b606b96e83486c67597fa19bffb9e3))
* **settings:** organize and paginate document settings (AYC-2008) ([#2451](https://github.com/ayunis-core/ayunis-core/issues/2451)) ([a11e9b4](https://github.com/ayunis-core/ayunis-core/commit/a11e9b4331e666a0fb21077009f6e42d41794591))
* **teams:** label team roles as team-manager and team-administrator (AYC-1761) ([#2458](https://github.com/ayunis-core/ayunis-core/issues/2458)) ([3950df6](https://github.com/ayunis-core/ayunis-core/commit/3950df671200eeab0ff4b64c8118b5b10a2dbe88))
* **teams:** use consistent german spelling for team roles (AYC-1762) ([#2456](https://github.com/ayunis-core/ayunis-core/issues/2456)) ([09c8e31](https://github.com/ayunis-core/ayunis-core/commit/09c8e31bf118a6b8950e927d5f554823b68c8f33))

## [2.78.0](https://github.com/ayunis-core/ayunis-core/compare/v2.77.0...v2.78.0) (2026-11-19)


### Features

* **chat:** send without waiting for files and show their processing progress (AYC-1823) ([#2353](https://github.com/ayunis-core/ayunis-core/issues/2353)) ([6274639](https://github.com/ayunis-core/ayunis-core/commit/62746395eeabbce9237b11c03ee96e92c82c5b6c))
* **documents:** configure organization and letterhead typography (AYC-1316) ([#2429](https://github.com/ayunis-core/ayunis-core/issues/2429)) ([d452d39](https://github.com/ayunis-core/ayunis-core/commit/d452d399a25ce9619e7d7b71dbb1264a33eb33c7))
* **documents:** preview letterhead PDFs and export editable Word letters (AYC-1223) ([#2431](https://github.com/ayunis-core/ayunis-core/issues/2431)) ([9262560](https://github.com/ayunis-core/ayunis-core/commit/9262560beda44db91038f5668d895c27a6079ee8))
* **integrations:** paginate the integrations settings pages (AYC-1969) ([#2426](https://github.com/ayunis-core/ayunis-core/issues/2426)) ([826e94f](https://github.com/ayunis-core/ayunis-core/commit/826e94f68633a9bc31666d5235d4082f3873b371))
* **letterheads:** preview sample letters in settings (AYC-1976) ([#2441](https://github.com/ayunis-core/ayunis-core/issues/2441)) ([0bfec08](https://github.com/ayunis-core/ayunis-core/commit/0bfec0800b11f131045a22693527e12d5af7bb87))


### Bug Fixes

* **outlook:** insert drafts into the open reply (AYC-1975) ([#2430](https://github.com/ayunis-core/ayunis-core/issues/2430)) ([d5a8aa1](https://github.com/ayunis-core/ayunis-core/commit/d5a8aa15f94d9bfed0d31f97e3ea64ee39be5a71))
* **outlook:** link admins to integrated apps and name the add-in ayunis outlook (AYC-1968) ([#2425](https://github.com/ayunis-core/ayunis-core/issues/2425)) ([1fe027e](https://github.com/ayunis-core/ayunis-core/commit/1fe027ea7336aac13fbca54e04e6cd01bab6035d))
* **outlook:** resolve pane and composer races (AYC-1963) ([#2424](https://github.com/ayunis-core/ayunis-core/issues/2424)) ([1f2eb6b](https://github.com/ayunis-core/ayunis-core/commit/1f2eb6b8d3ab33c2fb1f7c699b240377ede05f16))


### Performance Improvements

* **usage:** use indexes for the per-user usage report (AYC-1480) ([#2442](https://github.com/ayunis-core/ayunis-core/issues/2442)) ([d05c77e](https://github.com/ayunis-core/ayunis-core/commit/d05c77ef7dbe1decde5674c1274e62db1a1f3991))


### CI/CD

* **deploy:** only start staging deploy runs for main builds (AYC-000) ([#2440](https://github.com/ayunis-core/ayunis-core/issues/2440)) ([cc32c2c](https://github.com/ayunis-core/ayunis-core/commit/cc32c2c6579966bcce959c9baeeafdf1e414678c))
* **images:** upload sourcemaps in parallel so staging deploys sooner (AYC-000) ([#2428](https://github.com/ayunis-core/ayunis-core/issues/2428)) ([74d0990](https://github.com/ayunis-core/ayunis-core/commit/74d09905dee89a39a9fdc9df76a73ab8472f8fbb))

## [2.77.0](https://github.com/ayunis-core/ayunis-core/compare/v2.76.2...v2.77.0) (2026-11-18)


### Features

* **chat:** let admins add anonymization exceptions from the chat (AYC-1859) ([#2367](https://github.com/ayunis-core/ayunis-core/issues/2367)) ([57b5651](https://github.com/ayunis-core/ayunis-core/commit/57b56516acfe80171ac834adbeade9cf22c55ca1))
* **chat:** show unread notifications in tabs under the new chat input (AYC-1725) ([#2277](https://github.com/ayunis-core/ayunis-core/issues/2277)) ([a955830](https://github.com/ayunis-core/ayunis-core/commit/a9558309bb927c448687caf4b73c24c7ab9d33b6))
* **integrations:** show admins how to install the outlook add-in (AYC-1949) ([#2418](https://github.com/ayunis-core/ayunis-core/issues/2418)) ([efd99cc](https://github.com/ayunis-core/ayunis-core/commit/efd99ccd63c628fa4678c73a816605b88c62694e))
* **memory:** allow access to past chats per model (AYC-1822) ([#2394](https://github.com/ayunis-core/ayunis-core/issues/2394)) ([25e2b3e](https://github.com/ayunis-core/ayunis-core/commit/25e2b3e5b22cc955b40892e68cf287a05645990f))
* **notifications:** show the inbox in the sidebar navigation (AYC-1866) ([#2370](https://github.com/ayunis-core/ayunis-core/issues/2370)) ([6fcb1ea](https://github.com/ayunis-core/ayunis-core/commit/6fcb1eab4ad3638b0649017c48b65e2d4df8b760))
* **permissions:** control marketplace skill installation by role (AYC-896) ([#2381](https://github.com/ayunis-core/ayunis-core/issues/2381)) ([10e37b3](https://github.com/ayunis-core/ayunis-core/commit/10e37b3e1dd0dce32978b3fc20aad1461302f60e))
* **rag:** re-index documents when the org's embedding model changes (AYC-1919) ([#2410](https://github.com/ayunis-core/ayunis-core/issues/2410)) ([c197f43](https://github.com/ayunis-core/ayunis-core/commit/c197f430bfc8e250fb4434ab2750b7cfaf2a38a8))
* **recordings:** search transcripts and summaries of readable recordings in chat (AYC-1654) ([#2332](https://github.com/ayunis-core/ayunis-core/issues/2332)) ([a1d8079](https://github.com/ayunis-core/ayunis-core/commit/a1d807959eb893b36c1a5d50849d1a9b5f37a2ca))
* **security:** limit framing of the app to outlook origins (AYC-1899) ([#2397](https://github.com/ayunis-core/ayunis-core/issues/2397)) ([fb5b897](https://github.com/ayunis-core/ayunis-core/commit/fb5b89702d69edd394cd8a9744f404ec6b97dcba))


### Bug Fixes

* **chat:** show original code in fenced code blocks under anonymisation (AYC-1854) ([#2384](https://github.com/ayunis-core/ayunis-core/issues/2384)) ([23cc4f6](https://github.com/ayunis-core/ayunis-core/commit/23cc4f67a969512931bd5185eb3263a1652afc49))
* **embeddings:** support ollama embeddings and reject unusable models at upload (AYC-1916) ([#2404](https://github.com/ayunis-core/ayunis-core/issues/2404)) ([0c19d84](https://github.com/ayunis-core/ayunis-core/commit/0c19d8411cc332e44f8f82af6d37b68abdbbbebe))
* **models:** guard embedding model catalog edits while documents are indexed (AYC-1918) ([#2403](https://github.com/ayunis-core/ayunis-core/issues/2403)) ([3c589ae](https://github.com/ayunis-core/ayunis-core/commit/3c589aec64d031cd4def1233612f968dc2058c83))
* **rag:** read 2560-dim child chunk embeddings back from the database (AYC-1828) ([#2402](https://github.com/ayunis-core/ayunis-core/issues/2402)) ([19ee768](https://github.com/ayunis-core/ayunis-core/commit/19ee768b953f4135af1385a52a9b02a2bbbe8716))
* **retrievers:** give qpdf a .pdf path for staged files (AYC-000) ([#2401](https://github.com/ayunis-core/ayunis-core/issues/2401)) ([612209a](https://github.com/ayunis-core/ayunis-core/commit/612209ae42b546bf53b7e35b43f10b111471a798))
* **sources:** parse only populated cells of xlsx sheets (AYC-1728) ([#2275](https://github.com/ayunis-core/ayunis-core/issues/2275)) ([0610fdc](https://github.com/ayunis-core/ayunis-core/commit/0610fdc6e8b82b0b8e3f5714b778bb2cec5538f1))


### Code Refactoring

* **tools:** register tool handlers from one entry list (AYC-000) ([#2406](https://github.com/ayunis-core/ayunis-core/issues/2406)) ([3e0908d](https://github.com/ayunis-core/ayunis-core/commit/3e0908da64d2abb9e8e53fb02ff41e1d0e73eae2))


### Documentation

* **skills:** create PRs before gh stack submit so titles pass PR Title Check (AYC-000) ([#2396](https://github.com/ayunis-core/ayunis-core/issues/2396)) ([dadde51](https://github.com/ayunis-core/ayunis-core/commit/dadde51060fb9110ca2bccf372c2acc79f6748a6))


### CI/CD

* **scripts:** make duplication filter work on jq 1.8 (AYC-000) ([#2398](https://github.com/ayunis-core/ayunis-core/issues/2398)) ([c14c736](https://github.com/ayunis-core/ayunis-core/commit/c14c736bbe24b34f241b3ceaa7a9d1d95fdfeb03))

## [2.76.2](https://github.com/ayunis-core/ayunis-core/compare/v2.76.1...v2.76.2) (2026-11-17)


### Bug Fixes

* **config:** require MINIO_PUBLIC_USE_SSL in production (AYC-1886) ([#2390](https://github.com/ayunis-core/ayunis-core/issues/2390)) ([4575446](https://github.com/ayunis-core/ayunis-core/commit/4575446ae1356144dabd57aa8f8e17da7d9de76e))

## [2.76.1](https://github.com/ayunis-core/ayunis-core/compare/v2.76.0...v2.76.1) (2026-11-17)


### Bug Fixes

* **config:** require MINIO_PUBLIC_ENDPOINT in production (AYC-1886) ([#2386](https://github.com/ayunis-core/ayunis-core/issues/2386)) ([93676d9](https://github.com/ayunis-core/ayunis-core/commit/93676d9e06ce85e4257e1d5a22181b8a3dbbbd71))

## [2.76.0](https://github.com/ayunis-core/ayunis-core/compare/v2.75.0...v2.76.0) (2026-11-17)


### Features

* **chat:** add copy button beneath submitted chat messages (AYC-1717) ([#2272](https://github.com/ayunis-core/ayunis-core/issues/2272)) ([7661f5d](https://github.com/ayunis-core/ayunis-core/commit/7661f5dd3535df57139a616de6d711dddec9980c))
* **chat:** support HTML file uploads (AYC-1816) ([#2374](https://github.com/ayunis-core/ayunis-core/issues/2374)) ([f68037c](https://github.com/ayunis-core/ayunis-core/commit/f68037cf63ac78773564de0b0577c687eca39fca))
* **mcp:** hand chat files to mcp tools that declare file params (AYC-1882) ([#2379](https://github.com/ayunis-core/ayunis-core/issues/2379)) ([6b50738](https://github.com/ayunis-core/ayunis-core/commit/6b5073815c506cbf70a584cace2a740e3cb460ff))
* **outlook:** compose and answer emails with ayunis in a task pane (AYC-1591) ([#2354](https://github.com/ayunis-core/ayunis-core/issues/2354)) ([2518d6b](https://github.com/ayunis-core/ayunis-core/commit/2518d6be2a6a66eb2b699f2ffbb65f0e8390d0b5))
* **webhooks:** send the chat mode with usage webhooks (AYC-1727) ([#2294](https://github.com/ayunis-core/ayunis-core/issues/2294)) ([3fe81ce](https://github.com/ayunis-core/ayunis-core/commit/3fe81cea80a67c8634c493247d14f5b49ff8b1f9))
* **workspaces:** work with colleagues in shared workspaces (AYC-1701) ([#2385](https://github.com/ayunis-core/ayunis-core/issues/2385)) ([368a2e1](https://github.com/ayunis-core/ayunis-core/commit/368a2e181b66f318d7d04c3be71a798dc2a9f3a0))


### Bug Fixes

* **auth:** coalesce concurrent refreshes (AYC-1858) ([#2366](https://github.com/ayunis-core/ayunis-core/issues/2366)) ([f03ed22](https://github.com/ayunis-core/ayunis-core/commit/f03ed22c044b3242fe3947735843498738dd872d))
* **inference:** validate Claude tool calls (AYC-1863) ([#2368](https://github.com/ayunis-core/ayunis-core/issues/2368)) ([5ebe5a3](https://github.com/ayunis-core/ayunis-core/commit/5ebe5a3fbfab3ad8c354adee3318c7be8be76890))
* **invites:** allow valid imported invitations (AYC-1497) ([#2372](https://github.com/ayunis-core/ayunis-core/issues/2372)) ([da53622](https://github.com/ayunis-core/ayunis-core/commit/da536229a63af0322b74328e9792b8f9449dbef2))


### Code Refactoring

* **rag:** use native typeorm vector columns (AYC-1827) ([#2356](https://github.com/ayunis-core/ayunis-core/issues/2356)) ([7a75b47](https://github.com/ayunis-core/ayunis-core/commit/7a75b47b027462f5d58db72b679a497c5f549724))


### Documentation

* **skills:** sync code-review completeness (AYC-000) ([#2377](https://github.com/ayunis-core/ayunis-core/issues/2377)) ([c79e24e](https://github.com/ayunis-core/ayunis-core/commit/c79e24ef811842959f2d21b0070f0df30363d0f4))

## [2.75.0](https://github.com/ayunis-core/ayunis-core/compare/v2.74.2...v2.75.0) (2026-11-16)


### Features

* **mcp:** add admin instructions to mcp integrations (AYC-000) ([#2365](https://github.com/ayunis-core/ayunis-core/issues/2365)) ([0771921](https://github.com/ayunis-core/ayunis-core/commit/077192124a2120c21a90ce2259982c7e53f092b9))
* **office-addins:** put the outlook add-in behind a feature flag (AYC-1588) ([#2343](https://github.com/ayunis-core/ayunis-core/issues/2343)) ([3617513](https://github.com/ayunis-core/ayunis-core/commit/36175134a7c1a45a489bce654729a3af14114ad4))
* **sources:** support XML uploads (AYC-1595) ([#2358](https://github.com/ayunis-core/ayunis-core/issues/2358)) ([a2b85b0](https://github.com/ayunis-core/ayunis-core/commit/a2b85b01ef8026cd07e87ed86165d5d299f4529d))


### Bug Fixes

* **errors:** stop reporting middleware client errors as incidents (AYC-000) ([#2352](https://github.com/ayunis-core/ayunis-core/issues/2352)) ([358e2d7](https://github.com/ayunis-core/ayunis-core/commit/358e2d7b1d350e77725841ec5fbaf3dcae3e9564))
* **mcp:** verify personal credentials before saving (AYC-1536) ([#2359](https://github.com/ayunis-core/ayunis-core/issues/2359)) ([820c8d4](https://github.com/ayunis-core/ayunis-core/commit/820c8d40a0d2d0b684f7f499023997325d502ab4))
* **models:** allow auto/max as default when all models are anonymous (AYC-1776) ([#2364](https://github.com/ayunis-core/ayunis-core/issues/2364)) ([0b6867b](https://github.com/ayunis-core/ayunis-core/commit/0b6867bfa4f1c39b6f18ab6ea99c77272cb40f81))


### Performance Improvements

* **rag:** let a document's embedding batches follow EMBEDDINGS_MAX_CONCURRENCY (AYC-1803) ([#2348](https://github.com/ayunis-core/ayunis-core/issues/2348)) ([8cf8800](https://github.com/ayunis-core/ayunis-core/commit/8cf88003e6ada59ca70c8418d0ddc1f4c6302798))
* **rag:** write a document's chunks and vectors with plain bulk inserts (AYC-1814) ([#2351](https://github.com/ayunis-core/ayunis-core/issues/2351)) ([abd5ff7](https://github.com/ayunis-core/ayunis-core/commit/abd5ff72d2d5e233b4d3a477443b34eea19a3922))
* **sources:** precompute embeddings during document ocr (AYC-1813) ([#2349](https://github.com/ayunis-core/ayunis-core/issues/2349)) ([c25b1cb](https://github.com/ayunis-core/ayunis-core/commit/c25b1cbcc3997953dfe917fadf9a0b6985af2bf5))

## [2.74.2](https://github.com/ayunis-core/ayunis-core/compare/v2.74.1...v2.74.2) (2026-11-12)


### Performance Improvements

* **rag:** send a document's embedding batches in parallel (AYC-1803) ([#2341](https://github.com/ayunis-core/ayunis-core/issues/2341)) ([1094ee0](https://github.com/ayunis-core/ayunis-core/commit/1094ee032703f8248b3efe64a10b90561ed10da3))

## [2.74.1](https://github.com/ayunis-core/ayunis-core/compare/v2.74.0...v2.74.1) (2026-11-12)


### Performance Improvements

* **retrievers:** run ocr batches of a document in parallel and shorten the ocr retry budget (AYC-1800) ([#2339](https://github.com/ayunis-core/ayunis-core/issues/2339)) ([1f8cf59](https://github.com/ayunis-core/ayunis-core/commit/1f8cf5980668240d5667c5deee3ff9231ccd35b5))

## [2.74.0](https://github.com/ayunis-core/ayunis-core/compare/v2.73.0...v2.74.0) (2026-11-12)


### Features

* **chat:** confirm mcp tool calls in chat (AYC-1757) ([#2308](https://github.com/ayunis-core/ayunis-core/issues/2308)) ([48979f8](https://github.com/ayunis-core/ayunis-core/commit/48979f8b39b27788334c0ee5903d28db1b1343fd))


### Bug Fixes

* **chat:** open the new chat while its file is still processing (AYC-1801) ([#2338](https://github.com/ayunis-core/ayunis-core/issues/2338)) ([124d616](https://github.com/ayunis-core/ayunis-core/commit/124d616b12f67b3229047d46d20b4fd87109c4b7))
* **mcp:** clear saved user secrets when the server url changes (AYC-1779) ([#2323](https://github.com/ayunis-core/ayunis-core/issues/2323)) ([12b1696](https://github.com/ayunis-core/ayunis-core/commit/12b1696ca4f56b51619afc24b26bffa353055b46))


### Code Refactoring

* **ui:** add destructive-ghost button variant for delete buttons (AYC-1791) ([#2334](https://github.com/ayunis-core/ayunis-core/issues/2334)) ([ecdfb87](https://github.com/ayunis-core/ayunis-core/commit/ecdfb8762db30e2d5026b8232aa3a45adfeab17b))


### Tests

* **sources:** assert the 100 MiB pdf upload limit in direct-upload e2e (AYC-000) ([#2328](https://github.com/ayunis-core/ayunis-core/issues/2328)) ([6b13cb1](https://github.com/ayunis-core/ayunis-core/commit/6b13cb1c0f1a98e55d7658f20ca5a78667c74638))


### Miscellaneous

* **e2e:** regenerate the api client from the current openapi schema (AYC-000) ([#2337](https://github.com/ayunis-core/ayunis-core/issues/2337)) ([900ae94](https://github.com/ayunis-core/ayunis-core/commit/900ae945ea8e014785dde716e6bc1485c2fb688d))

## [2.73.0](https://github.com/ayunis-core/ayunis-core/compare/v2.72.0...v2.73.0) (2026-11-11)


### Features

* **academy:** show video completion status in the academy (AYC-1093) ([#2285](https://github.com/ayunis-core/ayunis-core/issues/2285)) ([f7b348f](https://github.com/ayunis-core/ayunis-core/commit/f7b348f5e33f977529007e22b70c112112ed7f70))
* **analytics:** send product analytics events to openpanel (AYC-1750) ([#2306](https://github.com/ayunis-core/ayunis-core/issues/2306)) ([c0b6053](https://github.com/ayunis-core/ayunis-core/commit/c0b6053766a2ac12687a862c61b8e719b41dbd2c))
* **inbox:** open notifications next to the list in a split view (AYC-1767) ([#2314](https://github.com/ayunis-core/ayunis-core/issues/2314)) ([b469174](https://github.com/ayunis-core/ayunis-core/commit/b469174603b81a894b73385ccd3a4bed57209093))
* **mcp:** let customers set the server url of marketplace integrations (AYC-1572) ([#2155](https://github.com/ayunis-core/ayunis-core/issues/2155)) ([b21bf53](https://github.com/ayunis-core/ayunis-core/commit/b21bf533b0209e028fbabebe6dd6418e2b29f874))
* **skills:** group personal and organisation/team owners in the skill owner select (AYC-1758) ([#2305](https://github.com/ayunis-core/ayunis-core/issues/2305)) ([c55bd93](https://github.com/ayunis-core/ayunis-core/commit/c55bd939958f59a0cdbb7ef8b0f0bbb18fed7f90))
* **sources:** accept PDFs up to 100 MB (AYC-1783) ([#2326](https://github.com/ayunis-core/ayunis-core/issues/2326)) ([38dfb1a](https://github.com/ayunis-core/ayunis-core/commit/38dfb1a7a78454e62459e42216008df5dac61d4e))
* **sources:** count direct upload session outcomes in appsignal (AYC-1772) ([#2311](https://github.com/ayunis-core/ayunis-core/issues/2311)) ([d1e0672](https://github.com/ayunis-core/ayunis-core/commit/d1e0672ae943eb7c8471d11c8c43a1abc67e750a))
* **sources:** process large documents from disk instead of memory (AYC-1729) ([#2280](https://github.com/ayunis-core/ayunis-core/issues/2280)) ([95c6388](https://github.com/ayunis-core/ayunis-core/commit/95c63883c27521c20ccfeb500bb0ea87fac731d5))
* **sources:** run ingestion in a separate worker process (AYC-1546) ([#2194](https://github.com/ayunis-core/ayunis-core/issues/2194)) ([6dcb123](https://github.com/ayunis-core/ayunis-core/commit/6dcb123132eb44d39bb631c672204d3e7934b527))


### Bug Fixes

* **auth:** serialize session issuance with revocation (AYC-1733) ([#2283](https://github.com/ayunis-core/ayunis-core/issues/2283)) ([1e4e178](https://github.com/ayunis-core/ayunis-core/commit/1e4e17882e82c42d683bb9c0b69ce7d01f285b57))
* **providers:** send provider fetch over http/1.1 (AYC-1774) ([#2315](https://github.com/ayunis-core/ayunis-core/issues/2315)) ([98e6edd](https://github.com/ayunis-core/ayunis-core/commit/98e6edda5764e473a9d932aaa8b9863fe1ed4e30))
* **sources:** retry gotenberg timeouts once and send a full queue elsewhere (AYC-1741) ([#2286](https://github.com/ayunis-core/ayunis-core/issues/2286)) ([a95fc14](https://github.com/ayunis-core/ayunis-core/commit/a95fc14c3f1e24acfb50cc25cba80c43dd73bebb))


### Tests

* **academy:** mock the confetti celebration in the confirm chapter test (AYC-000) ([#2310](https://github.com/ayunis-core/ayunis-core/issues/2310)) ([f5692b1](https://github.com/ayunis-core/ayunis-core/commit/f5692b1d0888d7b18408475f446495fe47c3b52d))

## [2.72.0](https://github.com/ayunis-core/ayunis-core/compare/v2.71.0...v2.72.0) (2026-11-10)


### Features

* **chat:** add audio recording upload option to chat input menu (AYC-1724) ([#2273](https://github.com/ayunis-core/ayunis-core/issues/2273)) ([8e58991](https://github.com/ayunis-core/ayunis-core/commit/8e589916bc0191dfb5a0135326621bd18d9a6e63))
* **chat:** create and edit routines from the chat (AYC-1726) ([#2274](https://github.com/ayunis-core/ayunis-core/issues/2274)) ([57a47ec](https://github.com/ayunis-core/ayunis-core/commit/57a47ec5491deb9931afba43ea45f05d299e6109))
* **invites:** resend all expired invites at once (AYC-1625) ([#2251](https://github.com/ayunis-core/ayunis-core/issues/2251)) ([651ac97](https://github.com/ayunis-core/ayunis-core/commit/651ac979e651410a75489d411d3e92226a3164eb))
* **models:** grey out unavailable modes and unify mode names (AYC-1716) ([#2204](https://github.com/ayunis-core/ayunis-core/issues/2204)) ([e6cd57e](https://github.com/ayunis-core/ayunis-core/commit/e6cd57e3affab9c75fea8704519a2dbd04a401c6))
* **outlook:** sign in to ayunis from the outlook task pane (AYC-1589) ([#2268](https://github.com/ayunis-core/ayunis-core/issues/2268)) ([61c9093](https://github.com/ayunis-core/ayunis-core/commit/61c909383039a08ab6a18282206fe1e1bd5b4b3d))
* **ownership:** group skill and knowledge-base lists by owner (AYC-1713) ([#2257](https://github.com/ayunis-core/ayunis-core/issues/2257)) ([1d54f17](https://github.com/ayunis-core/ayunis-core/commit/1d54f174f8a64b2f307a5016ffcc6b6d636bc882))
* **ownership:** let teams and the organization own skills and knowledge bases (AYC-1642) ([#2212](https://github.com/ayunis-core/ayunis-core/issues/2212)) ([ba4144e](https://github.com/ayunis-core/ayunis-core/commit/ba4144e01b9cde9aa11701086af76534b24a6eaa))
* **shares:** stop creating shares from the share tab (AYC-1712) ([#2255](https://github.com/ayunis-core/ayunis-core/issues/2255)) ([ec327b6](https://github.com/ayunis-core/ayunis-core/commit/ec327b664eedb81bc42cb4c1c80a29a3d1b120a4))


### Bug Fixes

* **chat:** create a routine only once per chat proposal (AYC-1726) ([#2282](https://github.com/ayunis-core/ayunis-core/issues/2282)) ([fc23caf](https://github.com/ayunis-core/ayunis-core/commit/fc23caf94ce7b8caac9857c1d6d26dc5c904f2e5))
* **settings:** remove non-functional delete account button (AYC-1512) ([#2271](https://github.com/ayunis-core/ayunis-core/issues/2271)) ([93be0f1](https://github.com/ayunis-core/ayunis-core/commit/93be0f116b062d504d60f9430e2796b815448cc8))
* **settings:** show unavailable personal model modes (AYC-1721) ([#2270](https://github.com/ayunis-core/ayunis-core/issues/2270)) ([71d398d](https://github.com/ayunis-core/ayunis-core/commit/71d398d9ae59f8b937133849d718e2b585ca9038))


### Code Refactoring

* **shares:** remove leftover prompt references (AYC-1644) ([#2208](https://github.com/ayunis-core/ayunis-core/issues/2208)) ([0c4b780](https://github.com/ayunis-core/ayunis-core/commit/0c4b78024dd3bbbcd4ed8b18d5f2d05df45d61f4))


### Documentation

* **deploy:** add upgrade notes for the 2.71.0 direct-upload prerequisites (AYC-1616) ([#2260](https://github.com/ayunis-core/ayunis-core/issues/2260)) ([dd5d210](https://github.com/ayunis-core/ayunis-core/commit/dd5d210d079dd59f7e42f8703a1ba490c763fcc4))


### CI/CD

* **previews:** build and describe PR preview deployments (AYC-000) ([#2259](https://github.com/ayunis-core/ayunis-core/issues/2259)) ([3a749d4](https://github.com/ayunis-core/ayunis-core/commit/3a749d40e5593304d0b854168fad6d6d41c091f3))

## [2.71.0](https://github.com/ayunis-core/ayunis-core/compare/v2.70.0...v2.71.0) (2026-11-09)


### Features

* **sources:** transcribe uploaded recordings whole and cap them by configuration (AYC-1544) ([#2235](https://github.com/ayunis-core/ayunis-core/issues/2235)) ([7bf7217](https://github.com/ayunis-core/ayunis-core/commit/7bf7217d23a2a0ab0e001971ef26b1fef81f2b65))
* **sources:** upload files from the browser straight to object storage (AYC-1541) ([#2148](https://github.com/ayunis-core/ayunis-core/issues/2148)) ([44ba914](https://github.com/ayunis-core/ayunis-core/commit/44ba914996855618e17f6f355c098712f47db4a4))


### Bug Fixes

* **budget-alerts:** warn admins when users on the default credit limit near it (AYC-1704) ([#2248](https://github.com/ayunis-core/ayunis-core/issues/2248)) ([3d64e57](https://github.com/ayunis-core/ayunis-core/commit/3d64e57bb9316083bb7d68e6440a8f26bc5eb4f5))


### Performance Improvements

* **sources:** stream uploaded recordings to disk instead of buffering them (AYC-1694) ([#2239](https://github.com/ayunis-core/ayunis-core/issues/2239)) ([1cea073](https://github.com/ayunis-core/ayunis-core/commit/1cea0735ed8ec76a1f7c6fdbe54939893429dbd8))


### Documentation

* **outlook:** add ground-work spike for the outlook integration (AYC-1463) ([#2132](https://github.com/ayunis-core/ayunis-core/issues/2132)) ([4e50e3f](https://github.com/ayunis-core/ayunis-core/commit/4e50e3fe91bdef63ce1372227cbe3c567ef2bf22))
* **outlook:** correct the framing premise in the spike (AYC-1463) ([#2249](https://github.com/ayunis-core/ayunis-core/issues/2249)) ([22707d3](https://github.com/ayunis-core/ayunis-core/commit/22707d36517a375d34707af882bdee91518aaec8))


### Tests

* **models:** keep each user's default when users share a model (AYC-1478) ([#2250](https://github.com/ayunis-core/ayunis-core/issues/2250)) ([4ee2c0e](https://github.com/ayunis-core/ayunis-core/commit/4ee2c0e901d640f322bd1061626b36f6e97bf117))

## [2.70.0](https://github.com/ayunis-core/ayunis-core/compare/v2.69.0...v2.70.0) (2026-11-08)


### Features

* **budget-alerts:** warn admins when an API key nears its credit limit (AYC-000) ([#1801](https://github.com/ayunis-core/ayunis-core/issues/1801)) ([4742602](https://github.com/ayunis-core/ayunis-core/commit/474260250f19dfa07ab8b14217cd092145a5027d))
* **chat:** read assistant messages aloud in a matching voice (AYC-1690) ([#2234](https://github.com/ayunis-core/ayunis-core/issues/2234)) ([f11485b](https://github.com/ayunis-core/ayunis-core/commit/f11485bf6f3f4ac27592808d43d1a96da66ce6d2))
* **chat:** reattach to running chats and show them in the sidebar (AYC-1689) ([#2230](https://github.com/ayunis-core/ayunis-core/issues/2230)) ([03ba1dd](https://github.com/ayunis-core/ayunis-core/commit/03ba1dd8ecb80646ece4e6009792c6602780655e))
* **inbox:** start a chat about a notification directly from its page (AYC-1692) ([#2231](https://github.com/ayunis-core/ayunis-core/issues/2231)) ([9a70f50](https://github.com/ayunis-core/ayunis-core/commit/9a70f508b6c1bf629d8f2ad4922e47a7968f5731))
* **notifications:** show release notes in the inbox instead of the Announcable widget (AYC-1687) ([#2227](https://github.com/ayunis-core/ayunis-core/issues/2227)) ([595cfd6](https://github.com/ayunis-core/ayunis-core/commit/595cfd6a0d703340f4f22d22d180b75cdddc82d3))
* **routines:** add scheduled routines with a notifications inbox (AYC-1670) ([#2220](https://github.com/ayunis-core/ayunis-core/issues/2220)) ([fa55f17](https://github.com/ayunis-core/ayunis-core/commit/fa55f177588dd566250f5d1ade78c8163b6139f1))


### Bug Fixes

* **routines:** show a manually started routine run in the sidebar at once (AYC-1693) ([#2233](https://github.com/ayunis-core/ayunis-core/issues/2233)) ([99fd79f](https://github.com/ayunis-core/ayunis-core/commit/99fd79f3d2bd674e642b94409048c13f92dd56bc))
* **sources:** keep one slow office document from failing other conversions (AYC-1641) ([#2206](https://github.com/ayunis-core/ayunis-core/issues/2206)) ([5a499f0](https://github.com/ayunis-core/ayunis-core/commit/5a499f0bc94c8471a4b3d0fe56024e8b44d30f55))
* **sources:** show a conversion timeout as a timeout, in the user's language (AYC-1641) ([#2207](https://github.com/ayunis-core/ayunis-core/issues/2207)) ([c9347e7](https://github.com/ayunis-core/ayunis-core/commit/c9347e723fa8044805140ffad5a6c606bf4b5b7d))


### Documentation

* **agent:** remove scalability-review and scale-out references (AYC-000) ([#2228](https://github.com/ayunis-core/ayunis-core/issues/2228)) ([92d864a](https://github.com/ayunis-core/ayunis-core/commit/92d864a92c26fb9bb93823bab6957996b62b1a9c))
* **agents:** centralize testing guidance in backend-testing and frontend-testing (AYC-000) ([#2236](https://github.com/ayunis-core/ayunis-core/issues/2236)) ([6edbf30](https://github.com/ayunis-core/ayunis-core/commit/6edbf30189bb6f22e3e599386292962881fbce50))
* **agents:** sync agent skills and instructions from agentfiles (AYC-000) ([#2238](https://github.com/ayunis-core/ayunis-core/issues/2238)) ([8d7a287](https://github.com/ayunis-core/ayunis-core/commit/8d7a28719df655c7a9bf86b4662dbd42c582dc06))
* **skills:** sync gh stack workflow and finish-pr from agentfiles (AYC-000) ([#2237](https://github.com/ayunis-core/ayunis-core/issues/2237)) ([4c40d13](https://github.com/ayunis-core/ayunis-core/commit/4c40d13bbb7fe3af5d1852496b4ac0b015d97639))


### Tests

* **e2e:** make the routine owner-scope spec deterministic (AYC-1669) ([#2222](https://github.com/ayunis-core/ayunis-core/issues/2222)) ([3fd3088](https://github.com/ayunis-core/ayunis-core/commit/3fd3088e0db3c0d00b3908ab2cc8e0b007467467))


### CI/CD

* **e2e:** shard the browser e2e tests across two runners (AYC-1683) ([#2223](https://github.com/ayunis-core/ayunis-core/issues/2223)) ([24081f3](https://github.com/ayunis-core/ayunis-core/commit/24081f32e315dffbf2c005ac68b7c4977a1a4a14))

## [2.69.0](https://github.com/ayunis-core/ayunis-core/compare/v2.68.0...v2.69.0) (2026-11-06)


### Features

* **chat:** show reasoning and tool preparation while the model works (AYC-1613) ([#2203](https://github.com/ayunis-core/ayunis-core/issues/2203)) ([f556bf9](https://github.com/ayunis-core/ayunis-core/commit/f556bf9cf2fc408522ebf3efe6f7ef1bc4eb19cf))
* **teams:** add team roles and let team admins manage their teams (AYC-1599) ([#2191](https://github.com/ayunis-core/ayunis-core/issues/2191)) ([e4cdbb3](https://github.com/ayunis-core/ayunis-core/commit/e4cdbb387adeb8d857f70701f4a7d2dd4a957a5f))


### Bug Fixes

* **models:** drop fallback sentence from auto mode description (AYC-1640) ([#2205](https://github.com/ayunis-core/ayunis-core/issues/2205)) ([3b8e5f9](https://github.com/ayunis-core/ayunis-core/commit/3b8e5f9437790837eed1fe1279cb8bf26e21f48a))


### Performance Improvements

* **chat:** render streaming answers incrementally (AYC-1610) ([#2192](https://github.com/ayunis-core/ayunis-core/issues/2192)) ([27c5f43](https://github.com/ayunis-core/ayunis-core/commit/27c5f4346fc7974d1e12c109abc83f9c928dc798))
* **runs:** run a turn's tool calls concurrently (AYC-1608) ([#2187](https://github.com/ayunis-core/ayunis-core/issues/2187)) ([6ea74ab](https://github.com/ayunis-core/ayunis-core/commit/6ea74ab6f92257e2e561e5d8045c526a6f04dc65))

## [2.68.0](https://github.com/ayunis-core/ayunis-core/compare/v2.67.1...v2.68.0) (2026-11-06)


### Features

* **frontend:** warn users on outdated browsers (AYC-1597) ([#2197](https://github.com/ayunis-core/ayunis-core/issues/2197)) ([ef7242c](https://github.com/ayunis-core/ayunis-core/commit/ef7242ceafb941df336028488093c1210c90309e))


### Bug Fixes

* **chat:** resolve replacement model grants in existing chats (AYC-1623) ([#2200](https://github.com/ayunis-core/ayunis-core/issues/2200)) ([49d0ac5](https://github.com/ayunis-core/ayunis-core/commit/49d0ac5536b1d7db29f00076c6acd757d833542e))


### Performance Improvements

* **chat:** start a new chat's first answer without fixed waits (AYC-1611) ([#2196](https://github.com/ayunis-core/ayunis-core/issues/2196)) ([1e3da3b](https://github.com/ayunis-core/ayunis-core/commit/1e3da3bc3c3388cbb7db6a408d9b7c8d719ab69f))
* **inference:** request medium effort from claude models (AYC-1606) ([#2186](https://github.com/ayunis-core/ayunis-core/issues/2186)) ([d9367ce](https://github.com/ayunis-core/ayunis-core/commit/d9367ce6f90ecde43ab76cbe20e4e0df15cc560b))
* **retrieval:** search several documents and phrasings in one call (AYC-1612) ([#2188](https://github.com/ayunis-core/ayunis-core/issues/2188)) ([c814453](https://github.com/ayunis-core/ayunis-core/commit/c81445351d1bb7f096d8763c5fe64acf2ae9d691))
* **runs:** throttle streamed message snapshots (AYC-1609) ([#2190](https://github.com/ayunis-core/ayunis-core/issues/2190)) ([8d2bcab](https://github.com/ayunis-core/ayunis-core/commit/8d2bcab42863abc7bc4f31d922bdd9dd7bbfef06))
* **web-research:** return main page text in one call and fetch each url once per run (AYC-1607) ([#2189](https://github.com/ayunis-core/ayunis-core/issues/2189)) ([75151ff](https://github.com/ayunis-core/ayunis-core/commit/75151ff387ef5ccc2bd8dff5ee161e9567d1fa64))

## [2.67.1](https://github.com/ayunis-core/ayunis-core/compare/v2.67.0...v2.67.1) (2026-11-06)


### Bug Fixes

* **chat:** keep existing chats usable across model grants (AYC-1623) ([#2198](https://github.com/ayunis-core/ayunis-core/issues/2198)) ([7b21fed](https://github.com/ayunis-core/ayunis-core/commit/7b21fed1697ee7cc1adabcc7e601029d739b2656))

## [2.67.0](https://github.com/ayunis-core/ayunis-core/compare/v2.66.0...v2.67.0) (2026-11-05)


### Features

* **admin:** sort user, invite and organization lists by column (AYC-1518) ([#2174](https://github.com/ayunis-core/ayunis-core/issues/2174)) ([61bd360](https://github.com/ayunis-core/ayunis-core/commit/61bd3602a22be1c6bbf45f7a7d137d17b9fb91aa))
* **permissions:** split share permissions into team and organisation scope (AYC-1598) ([#2185](https://github.com/ayunis-core/ayunis-core/issues/2185)) ([90a9396](https://github.com/ayunis-core/ayunis-core/commit/90a9396d5440f12db840164d2d23cae2c35ff4ea))


### Bug Fixes

* **chat:** render escaped source citations (AYC-1451) ([#2169](https://github.com/ayunis-core/ayunis-core/issues/2169)) ([2b76e09](https://github.com/ayunis-core/ayunis-core/commit/2b76e093ec3a52532205ce404608b0f182804052))
* **inference:** classify bedrock "input is too long" as a context-length rejection (AYC-1392) ([#2172](https://github.com/ayunis-core/ayunis-core/issues/2172)) ([634765a](https://github.com/ayunis-core/ayunis-core/commit/634765a76721c76c4ef118017f61d9edc781d07f))
* **mcp:** run schema update and user credential cleanup in one transaction (AYC-1450) ([#2171](https://github.com/ayunis-core/ayunis-core/issues/2171)) ([1cc1769](https://github.com/ayunis-core/ayunis-core/commit/1cc1769e4f55694bc9fa7307643b1c255803e69b))
* **onboarding:** prioritize welcome video over product updates (AYC-1446) ([#2170](https://github.com/ayunis-core/ayunis-core/issues/2170)) ([a8292b6](https://github.com/ayunis-core/ayunis-core/commit/a8292b691835964a673e941e2b5529096584e889))

## [2.66.0](https://github.com/ayunis-core/ayunis-core/compare/v2.65.1...v2.66.0) (2026-11-04)


### Features

* **auth:** add explicit sso account linking in settings (AYC-1174) ([#2166](https://github.com/ayunis-core/ayunis-core/issues/2166)) ([5e7f78a](https://github.com/ayunis-core/ayunis-core/commit/5e7f78a0468e3f31424a8f6d6cc03b9759b01228))
* **knowledge-bases:** open the detail view after creating a personal knowledge base (AYC-1490) ([#2154](https://github.com/ayunis-core/ayunis-core/issues/2154)) ([9f49ae0](https://github.com/ayunis-core/ayunis-core/commit/9f49ae0e4fff7e933aa400d2de5fe56f40307bff))
* **search:** add a clear control to search fields (AYC-1520) ([#2151](https://github.com/ayunis-core/ayunis-core/issues/2151)) ([9be014a](https://github.com/ayunis-core/ayunis-core/commit/9be014a93a08983f8cbe16bbe6860e77b2338594))


### Bug Fixes

* **anonymization:** cover personnel number context (AYC-1555) ([#2165](https://github.com/ayunis-core/ayunis-core/issues/2165)) ([d30022a](https://github.com/ayunis-core/ayunis-core/commit/d30022a9e1729b852719d81b82a2bec52cd1b40e))
* **anonymization:** detect personnel numbers (AYC-1555) ([#2164](https://github.com/ayunis-core/ayunis-core/issues/2164)) ([61ae580](https://github.com/ayunis-core/ayunis-core/commit/61ae58007235e0524d1a557440d26d1f740c4a6f))
* **artifacts:** honor letterhead page rotation in pdf export (AYC-1534) ([#2149](https://github.com/ayunis-core/ayunis-core/issues/2149)) ([c6779cd](https://github.com/ayunis-core/ayunis-core/commit/c6779cd5f3ad074527dabac1c2b09023cd62f69c))
* **auth:** make password changes atomic with session revocation (AYC-1436) ([#2161](https://github.com/ayunis-core/ayunis-core/issues/2161)) ([4f3ffc1](https://github.com/ayunis-core/ayunis-core/commit/4f3ffc1877fa4eb8319d76e92cf99d5e588f3e22))
* **chat:** preserve composer mode after submission (AYC-1573) ([#2159](https://github.com/ayunis-core/ayunis-core/issues/2159)) ([0f5c248](https://github.com/ayunis-core/ayunis-core/commit/0f5c248cfdd2483b482133f847f5863af4e5d03f))
* **chat:** show a clear error when the model exhausts its output limit (AYC-1562) ([#2160](https://github.com/ayunis-core/ayunis-core/issues/2160)) ([b74ca41](https://github.com/ayunis-core/ayunis-core/commit/b74ca417b71c9195aaef1da9a92b773200852ba4))
* **models:** raise the claude output-token limit to 64000 (AYC-1574) ([#2162](https://github.com/ayunis-core/ayunis-core/issues/2162)) ([b526135](https://github.com/ayunis-core/ayunis-core/commit/b526135f1934896bd8b6ed24b6412d8dd20805b7))
* **tools:** authorize CSV inputs before code execution (AYC-1558) ([#2150](https://github.com/ayunis-core/ayunis-core/issues/2150)) ([eb68fba](https://github.com/ayunis-core/ayunis-core/commit/eb68fba3a3c8ad8090df2b70321d4690996ed532))


### Documentation

* **agent:** require scope traceability for UI changes (AYC-000) ([#2168](https://github.com/ayunis-core/ayunis-core/issues/2168)) ([76553b8](https://github.com/ayunis-core/ayunis-core/commit/76553b8f20e440cf26baaaef9ce0336745e48451))
* **auth:** clarify microsoft sso onboarding (AYC-1174) ([#2153](https://github.com/ayunis-core/ayunis-core/issues/2153)) ([58cff1e](https://github.com/ayunis-core/ayunis-core/commit/58cff1e9e7e83554763b851577096ab5519c5e81))


### CI/CD

* **e2e:** stop merged-pr cleanup runs cancelling main e2e (AYC-000) ([#2167](https://github.com/ayunis-core/ayunis-core/issues/2167)) ([11bd5f5](https://github.com/ayunis-core/ayunis-core/commit/11bd5f56c60133191b05b8a5539a01d5fbfc6aa4))

## [2.65.1](https://github.com/ayunis-core/ayunis-core/compare/v2.65.0...v2.65.1) (2026-11-03)


### Bug Fixes

* **inference:** bound tiktoken encode to fixed-size chunks (AYC-1550) ([#2140](https://github.com/ayunis-core/ayunis-core/issues/2140)) ([e02cd20](https://github.com/ayunis-core/ayunis-core/commit/e02cd2029acc6741c127648cdc05600aeef3cd95))
* **orgs:** return 503 when the org lookup hits a pool connect timeout (AYC-1552) ([#2141](https://github.com/ayunis-core/ayunis-core/issues/2141)) ([5f1d768](https://github.com/ayunis-core/ayunis-core/commit/5f1d7683588ce71d8609fcc482079331efcf088b))
* **retrievers:** log gotenberg correlation id on unexpected conversion failures (AYC-1458) ([#2145](https://github.com/ayunis-core/ayunis-core/issues/2145)) ([73a0db3](https://github.com/ayunis-core/ayunis-core/commit/73a0db35a54a678a52b50937b308505a82432554))
* **teams:** paginate team member overview (AYC-1473) ([#2146](https://github.com/ayunis-core/ayunis-core/issues/2146)) ([f7472ff](https://github.com/ayunis-core/ayunis-core/commit/f7472ff1442cd22f7c81ada9819cfe2cd0352e63))


### Reverts

* **anonymize:** restore python 3.12 base image (AYC-000) ([#2144](https://github.com/ayunis-core/ayunis-core/issues/2144)) ([8fbcf82](https://github.com/ayunis-core/ayunis-core/commit/8fbcf826e532d1b361ac338c434aa2d3050940e0))


### Miscellaneous

* **deps-docker:** bump python in /ayunis-core-anonymize ([#2123](https://github.com/ayunis-core/ayunis-core/issues/2123)) ([5d12f40](https://github.com/ayunis-core/ayunis-core/commit/5d12f40fe69ed879090f315eb411ee18947d4d55))
* **deps-docker:** bump python in /ayunis-core-code-execution/sandbox ([#2124](https://github.com/ayunis-core/ayunis-core/issues/2124)) ([b2d1c86](https://github.com/ayunis-core/ayunis-core/commit/b2d1c86765d8668210daf217696a794f65da3187))
* **deps:** bump globals from 16.5.0 to 17.13.0 ([#2080](https://github.com/ayunis-core/ayunis-core/issues/2080)) ([97aa4e2](https://github.com/ayunis-core/ayunis-core/commit/97aa4e2a89e6a265280790f97c55d54ecb238788))


### CI/CD

* **releases:** drop the production release receiver now reported from infra (AYC-1494) ([#2131](https://github.com/ayunis-core/ayunis-core/issues/2131)) ([8fee92d](https://github.com/ayunis-core/ayunis-core/commit/8fee92d1511244e8130e42efc50b1213756323f4))

## [2.65.0](https://github.com/ayunis-core/ayunis-core/compare/v2.64.0...v2.65.0) (2026-11-02)


### Features

* **chat:** stream thinking transcript while the model thinks (AYC-1491) ([#2137](https://github.com/ayunis-core/ayunis-core/issues/2137)) ([11ee1e5](https://github.com/ayunis-core/ayunis-core/commit/11ee1e525c2643634082bed91ef4a8ba4b26c0b6))


### Bug Fixes

* **chat:** provide downloadable csv files (AYC-1487) ([#2133](https://github.com/ayunis-core/ayunis-core/issues/2133)) ([465cc2c](https://github.com/ayunis-core/ayunis-core/commit/465cc2ced14276386d07447c699a24aa7e6c8da5))
* **db:** return 503 when database pool acquisition times out (AYC-1530) ([#2136](https://github.com/ayunis-core/ayunis-core/issues/2136)) ([e19d684](https://github.com/ayunis-core/ayunis-core/commit/e19d68471f6c62c8bd6443e62c32bff780dd90a3))
* **invites:** reject invites beyond the ordered seats (AYC-1131) ([#1814](https://github.com/ayunis-core/ayunis-core/issues/1814)) ([e0d45f0](https://github.com/ayunis-core/ayunis-core/commit/e0d45f04694792d007a163a7c955e861abdf4486))
* **tools:** import csv data sources into spreadsheets (AYC-1445) ([#2138](https://github.com/ayunis-core/ayunis-core/issues/2138)) ([368b9b5](https://github.com/ayunis-core/ayunis-core/commit/368b9b5043f2764c5dbc5e19d33769652880f817))


### Code Refactoring

* **api:** publish provider-neutral connect sdk operations (AYC-1239) ([#2119](https://github.com/ayunis-core/ayunis-core/issues/2119)) ([49c891a](https://github.com/ayunis-core/ayunis-core/commit/49c891a723a27841ffa02fe567a594d08a19d7a5))
* **webhooks:** share core connect sdk contracts (AYC-1239) ([#2118](https://github.com/ayunis-core/ayunis-core/issues/2118)) ([2c6e163](https://github.com/ayunis-core/ayunis-core/commit/2c6e16391bcb31a332b016a5d988e0479bd7f1a1))


### Miscellaneous

* **deps:** bump @mistralai/mistralai from 2.6.4 to 3.4.0 ([#2129](https://github.com/ayunis-core/ayunis-core/issues/2129)) ([97d7958](https://github.com/ayunis-core/ayunis-core/commit/97d795874c4bdab639add4235b2653e54c91cfbd))
* **observability:** capture scoped http2 provider failures (AYC-1522) ([#2134](https://github.com/ayunis-core/ayunis-core/issues/2134)) ([b9896d5](https://github.com/ayunis-core/ayunis-core/commit/b9896d58c0ab3909524d28d1f10828865b08dd95))

## [2.64.0](https://github.com/ayunis-core/ayunis-core/compare/v2.63.0...v2.64.0) (2026-11-01)


### Features

* **models:** choose auto and max modes in the chat composer (AYC-441) ([#2098](https://github.com/ayunis-core/ayunis-core/issues/2098)) ([649c788](https://github.com/ayunis-core/ayunis-core/commit/649c7881cf28b8bc9c2c02fa6d9b9b6f06e91213))
* **webhooks:** emit academy progress for startdeliver kpis (AYC-919) ([#1785](https://github.com/ayunis-core/ayunis-core/issues/1785)) ([e192650](https://github.com/ayunis-core/ayunis-core/commit/e19265029c3c3c1ef6a6830978d3d5dff37d8d93))


### Bug Fixes

* **storage:** pin object operations to internal minio endpoint (AYC-885) ([#1661](https://github.com/ayunis-core/ayunis-core/issues/1661)) ([76df20b](https://github.com/ayunis-core/ayunis-core/commit/76df20bf3b0fc7cdb57ffe69f4e61e40ec55a91a))
* **super-admin:** make delete all invites button destructive red (AYC-000) ([#2120](https://github.com/ayunis-core/ayunis-core/issues/2120)) ([0389ea1](https://github.com/ayunis-core/ayunis-core/commit/0389ea1fe9b313708bf93854632060cd0c04aac1))


### Miscellaneous

* **deps:** bump @types/mjml from 5.0.0 to 5.4.1 in the typescript group across 1 directory ([#2105](https://github.com/ayunis-core/ayunis-core/issues/2105)) ([836d93f](https://github.com/ayunis-core/ayunis-core/commit/836d93fa04152f5ee2a37342f5d1156e5b7773d0))
* **deps:** bump vite from 8.3.4 to 8.3.5 in the vite group across 1 directory ([#2106](https://github.com/ayunis-core/ayunis-core/issues/2106)) ([e8f4944](https://github.com/ayunis-core/ayunis-core/commit/e8f4944c5c9103fbf2a7e3c2eed5e0255d81f962))

## [2.63.0](https://github.com/ayunis-core/ayunis-core/compare/v2.62.0...v2.63.0) (2026-10-29)


### Features

* **chat:** stream generated images through the app instead of presigned urls (AYC-1228) ([#2112](https://github.com/ayunis-core/ayunis-core/issues/2112)) ([59ac34c](https://github.com/ayunis-core/ayunis-core/commit/59ac34cdc1ac0547bba92f840d5292d57a9ce8c8))


### Bug Fixes

* **chat:** send image-only messages from a new chat (AYC-1496) ([#2116](https://github.com/ayunis-core/ayunis-core/issues/2116)) ([0b97bd0](https://github.com/ayunis-core/ayunis-core/commit/0b97bd0c8fa20306d4d85d45c5010b9b11f65bd6))
* **releases:** report releases after production deployment (AYC-1494) ([#2117](https://github.com/ayunis-core/ayunis-core/issues/2117)) ([74316ee](https://github.com/ayunis-core/ayunis-core/commit/74316ee17c7fdac0f428bc6331fd5cad7fd8fead))
* **usage:** reconcile Startdeliver credits (AYC-1203) ([#1868](https://github.com/ayunis-core/ayunis-core/issues/1868)) ([ca46dec](https://github.com/ayunis-core/ayunis-core/commit/ca46deccb3ceaceba31e6ec3e8423cd6c8c93554))


### Documentation

* **deploy:** note the 80 MiB image upload body size for reverse proxies (AYC-000) ([#2100](https://github.com/ayunis-core/ayunis-core/issues/2100)) ([df2376f](https://github.com/ayunis-core/ayunis-core/commit/df2376fcc045cc7a65167facd7d1722567773d63))


### Miscellaneous

* **bugbot:** reassess architecture when assumptions change (AYC-000) ([#2114](https://github.com/ayunis-core/ayunis-core/issues/2114)) ([6430e0d](https://github.com/ayunis-core/ayunis-core/commit/6430e0d8a51ff7e0a0fe7133bf8b6cb2df43c6f3))

## [2.62.0](https://github.com/ayunis-core/ayunis-core/compare/v2.61.1...v2.62.0) (2026-10-28)


### Features

* **chat:** add clickable url reference tokens (AYC-1475) ([#2113](https://github.com/ayunis-core/ayunis-core/issues/2113)) ([b97986c](https://github.com/ayunis-core/ayunis-core/commit/b97986cbf7c36b023708b1b3714b1874a9fe21c4))
* **subscriptions:** allow an optional fixed end on creation (AYC-1429) ([#2068](https://github.com/ayunis-core/ayunis-core/issues/2068)) ([ca88238](https://github.com/ayunis-core/ayunis-core/commit/ca882388763e6d4b67a64491a5b21f0f809ec7f7))
* **subscriptions:** announce expired fixed terms to listeners (AYC-1429) ([#2108](https://github.com/ayunis-core/ayunis-core/issues/2108)) ([43f7e54](https://github.com/ayunis-core/ayunis-core/commit/43f7e5490607a76afe86d405f2b68155def8eb09))


### Bug Fixes

* **artifacts:** preserve formatted list text in word exports (AYC-1461) ([#2107](https://github.com/ayunis-core/ayunis-core/issues/2107)) ([fc01e14](https://github.com/ayunis-core/ayunis-core/commit/fc01e1495aae6a7fc87fbdd7077622225e9b2187))
* **observability:** report to appsignal only with an explicit environment (AYC-000) ([#2111](https://github.com/ayunis-core/ayunis-core/issues/2111)) ([970bbbf](https://github.com/ayunis-core/ayunis-core/commit/970bbbf22c21a33db3dbc8cf6abf512fe52962a7))
* **openai-compat:** make one provider call per completion request (AYC-1050) ([#1777](https://github.com/ayunis-core/ayunis-core/issues/1777)) ([e6efa73](https://github.com/ayunis-core/ayunis-core/commit/e6efa73bd620952bf6fd84ab40567dd2995932e5))


### Code Refactoring

* **models:** collapse duplicate inference handlers into provider factories (AYC-1050) ([#1778](https://github.com/ayunis-core/ayunis-core/issues/1778)) ([1dd1263](https://github.com/ayunis-core/ayunis-core/commit/1dd1263bfc44c5ac3dc3650350ac245325bdf09e))


### Miscellaneous

* **runtime:** move the node runtime to node 26 (AYC-1009) ([#2110](https://github.com/ayunis-core/ayunis-core/issues/2110)) ([14215ed](https://github.com/ayunis-core/ayunis-core/commit/14215edd04e14ee58af767a245fb2fd05608e6d1))

## [2.61.1](https://github.com/ayunis-core/ayunis-core/compare/v2.61.0...v2.61.1) (2026-10-27)


### Bug Fixes

* **auth:** return service unavailable when token refresh hits a database timeout (AYC-1467) ([#2103](https://github.com/ayunis-core/ayunis-core/issues/2103)) ([ded9af4](https://github.com/ayunis-core/ayunis-core/commit/ded9af40e58d04c99ffc6daaf1db97a0825e0eac))


### Code Refactoring

* **network:** pair undici dispatchers with undici's own fetch (AYC-1009) ([#2086](https://github.com/ayunis-core/ayunis-core/issues/2086)) ([e282161](https://github.com/ayunis-core/ayunis-core/commit/e2821619d8f2ca31aff39558731a2cc2e3a0eb91))


### Miscellaneous

* **deps:** bump hookform resolvers to 6 and dedupe lockfile (AYC-000) ([#2085](https://github.com/ayunis-core/ayunis-core/issues/2085)) ([09399a3](https://github.com/ayunis-core/ayunis-core/commit/09399a3d422aecdd4583aa29ebb542e87393a8a0))
* **deps:** bump p-queue to 10 and dedupe lockfile (AYC-000) ([#2083](https://github.com/ayunis-core/ayunis-core/issues/2083)) ([8940343](https://github.com/ayunis-core/ayunis-core/commit/894034396cc51fecaa0db6f7884f76139ba1a664))
* **deps:** bump tsup to 9 and dedupe lockfile (AYC-000) ([#2084](https://github.com/ayunis-core/ayunis-core/issues/2084)) ([2caf487](https://github.com/ayunis-core/ayunis-core/commit/2caf487c2917f17124939b0152d66476320011b5))

## [2.61.0](https://github.com/ayunis-core/ayunis-core/compare/v2.60.1...v2.61.0) (2026-10-26)


### Features

* **admin-models:** show model cards instead of tier stars in admin model selection (AYC-524) ([#2074](https://github.com/ayunis-core/ayunis-core/issues/2074)) ([7f16e49](https://github.com/ayunis-core/ayunis-core/commit/7f16e496c7171d38bcdf8b0037e390692a2ff25e))
* **chat:** bound in-flight image upload bytes per process (AYC-1377) ([#2048](https://github.com/ayunis-core/ayunis-core/issues/2048)) ([48c2eeb](https://github.com/ayunis-core/ayunis-core/commit/48c2eebb40b4830b5a2869c5aa122946d100106a))
* **chat:** downscale uploaded images before storing them (AYC-1377) ([#2032](https://github.com/ayunis-core/ayunis-core/issues/2032)) ([170cfce](https://github.com/ayunis-core/ayunis-core/commit/170cfce30f9eefb7d3355813e96a0da9e845bd2b))


### Bug Fixes

* **deps:** patch critical storybook and sanitizer advisories (AYC-000) ([#2099](https://github.com/ayunis-core/ayunis-core/issues/2099)) ([f723566](https://github.com/ayunis-core/ayunis-core/commit/f723566be9884b8dc76b349d0c9630ca224b1e4b))
* **inference:** stream thinking summaries for default-thinking claude models (AYC-1374) ([#2064](https://github.com/ayunis-core/ayunis-core/issues/2064)) ([ec212f5](https://github.com/ayunis-core/ayunis-core/commit/ec212f5042e88c0d3568ba17d7efabb1bcbc6bc0))
* **sources:** index discovered pdfs as file sources (AYC-1031) ([#2094](https://github.com/ayunis-core/ayunis-core/issues/2094)) ([8a94339](https://github.com/ayunis-core/ayunis-core/commit/8a94339b37c4ae74b205013a934f5d9833500bbf))
* **threads:** enforce unique source assignments (AYC-547) ([#2075](https://github.com/ayunis-core/ayunis-core/issues/2075)) ([3f529e2](https://github.com/ayunis-core/ayunis-core/commit/3f529e28d30a6125d3e857cc8c2be968e3e530a5))


### Miscellaneous

* **deps-actions:** bump docker/login-action from 3.7.0 to 4.7.0 ([#2091](https://github.com/ayunis-core/ayunis-core/issues/2091)) ([616b274](https://github.com/ayunis-core/ayunis-core/commit/616b274b9c0c2b4ab0b17af818c453002153ff91))
* **deps-docker:** bump python in /ayunis-core-anonymize ([#2088](https://github.com/ayunis-core/ayunis-core/issues/2088)) ([3e4122e](https://github.com/ayunis-core/ayunis-core/commit/3e4122e2ae3552910d54b1fff7ff21e7d6ce99e3))
* **deps-sandbox:** bump pandas in /ayunis-core-code-execution/sandbox ([#2089](https://github.com/ayunis-core/ayunis-core/issues/2089)) ([d60d887](https://github.com/ayunis-core/ayunis-core/commit/d60d8873387aaeee418a08772745c5f1e762bb0f))
* **deps:** bump the nest group across 1 directory with 7 updates ([#2092](https://github.com/ayunis-core/ayunis-core/issues/2092)) ([9ce0802](https://github.com/ayunis-core/ayunis-core/commit/9ce0802888cc5cac231765110051298f6d58c89c))
* **deps:** bump the tanstack group across 1 directory with 3 updates ([#2090](https://github.com/ayunis-core/ayunis-core/issues/2090)) ([20d81c1](https://github.com/ayunis-core/ayunis-core/commit/20d81c18a085d97756b6d1e0a982581165d0330b))
* **sources:** expire failed queue jobs after 7 days (AYC-000) ([#2093](https://github.com/ayunis-core/ayunis-core/issues/2093)) ([40f1418](https://github.com/ayunis-core/ayunis-core/commit/40f1418270e4b707aa39ab6c2da02bec4ab2085f))

## [2.60.1](https://github.com/ayunis-core/ayunis-core/compare/v2.60.0...v2.60.1) (2026-10-23)


### Bug Fixes

* **inference:** stream claude tool input eagerly to avoid idle timeouts (AYC-1142) ([#2066](https://github.com/ayunis-core/ayunis-core/issues/2066)) ([234484c](https://github.com/ayunis-core/ayunis-core/commit/234484c1d948f5f37ebda2d4cdf0d7df0f9358b0))
* **invites:** explain subscription overlap during bulk import (AYC-1441) ([#2072](https://github.com/ayunis-core/ayunis-core/issues/2072)) ([21b9ca2](https://github.com/ayunis-core/ayunis-core/commit/21b9ca27621c61a4495e3d80bc80bbf11efdde93))
* **transcriptions:** transcribe uploaded audio in the processing worker (AYC-1440) ([#2071](https://github.com/ayunis-core/ayunis-core/issues/2071)) ([0adfbf8](https://github.com/ayunis-core/ayunis-core/commit/0adfbf8360b8a97ed94b9973e07e6fce9b25cc0e))


### Tests

* **database:** extend integration hook timeouts to 30 seconds (AYC-1370) ([#2047](https://github.com/ayunis-core/ayunis-core/issues/2047)) ([ea80bc6](https://github.com/ayunis-core/ayunis-core/commit/ea80bc6a1df8865fc3c00114d5365ad82c823f15))


### Miscellaneous

* **deps:** bump node runtime to 24.22.1 security release (AYC-000) ([#2076](https://github.com/ayunis-core/ayunis-core/issues/2076)) ([b57e6f1](https://github.com/ayunis-core/ayunis-core/commit/b57e6f1dd589a15a40966cffdba841ab0e8b9479))

## [2.60.0](https://github.com/ayunis-core/ayunis-core/compare/v2.59.0...v2.60.0) (2026-10-22)


### Features

* **anonymization:** raise the input cap to 60,000 characters (AYC-1427) ([#2063](https://github.com/ayunis-core/ayunis-core/issues/2063)) ([85bbea7](https://github.com/ayunis-core/ayunis-core/commit/85bbea740a1612f526f1bbcfed0351dfe80b4f21))
* **workspaces:** show when a workspace was last edited (AYC-957) ([#2046](https://github.com/ayunis-core/ayunis-core/issues/2046)) ([989c36b](https://github.com/ayunis-core/ayunis-core/commit/989c36be46d4c892d1c36cfb0dc354b6a4e99340))


### Bug Fixes

* **chat:** render source citations inside markdown tables (AYC-1422) ([#2062](https://github.com/ayunis-core/ayunis-core/issues/2062)) ([e8fb76f](https://github.com/ayunis-core/ayunis-core/commit/e8fb76f558bcb6d46690f7b328611dbde246fa22))
* **inference:** stop replaying terminal no-answer completions (AYC-1418) ([#2067](https://github.com/ayunis-core/ayunis-core/issues/2067)) ([546c61a](https://github.com/ayunis-core/ayunis-core/commit/546c61a850025d9eb74f3df3c1d2d989f84cddae))


### Performance Improvements

* **sources:** process four documents at once per instance (AYC-000) ([#2070](https://github.com/ayunis-core/ayunis-core/issues/2070)) ([26ccee2](https://github.com/ayunis-core/ayunis-core/commit/26ccee2a55b1c7757190bcd41ab25cd1592cb1d9))


### Miscellaneous

* **anonymization:** measure reuse with aggregate metrics (AYC-1434) ([#2069](https://github.com/ayunis-core/ayunis-core/issues/2069)) ([d383354](https://github.com/ayunis-core/ayunis-core/commit/d38335462c06e77893f53ad2c5493d6d48b8f64e))

## [2.59.0](https://github.com/ayunis-core/ayunis-core/compare/v2.58.2...v2.59.0) (2026-10-21)


### Features

* **artifacts:** auto-fit spreadsheet columns on boundary double-click (AYC-990) ([#2039](https://github.com/ayunis-core/ayunis-core/issues/2039)) ([f1b60af](https://github.com/ayunis-core/ayunis-core/commit/f1b60af222170ace49babcdf319c79bb3a14d8d2))
* **embeddings:** use the mistral embeddings server url when available (AYC-1395) ([#2038](https://github.com/ayunis-core/ayunis-core/issues/2038)) ([1c2f377](https://github.com/ayunis-core/ayunis-core/commit/1c2f377878875841c644cf9644a5c53345870b28))


### Bug Fixes

* **chat:** explain malformed tool call errors (AYC-1033) ([#2042](https://github.com/ayunis-core/ayunis-core/issues/2042)) ([8fdbb07](https://github.com/ayunis-core/ayunis-core/commit/8fdbb07a5cb6f21b59b1ea945a363800b1f5cee4))
* **inference:** bound mistral response start instead of whole stream (AYC-1360) ([#2029](https://github.com/ayunis-core/ayunis-core/issues/2029)) ([0cbcb32](https://github.com/ayunis-core/ayunis-core/commit/0cbcb32162973e5985a958e821973f3a10ca768d))


### Documentation

* **deployment:** correct backup retention default and note local disk use (AYC-1219) ([#2040](https://github.com/ayunis-core/ayunis-core/issues/2040)) ([7725698](https://github.com/ayunis-core/ayunis-core/commit/77256989f191b7a117d144fd0ce8913e167ed461))

## [2.58.2](https://github.com/ayunis-core/ayunis-core/compare/v2.58.1...v2.58.2) (2026-10-21)


### Bug Fixes

* **embeddings:** restore eu endpoint for mistral embeddings (AYC-1395) ([#2036](https://github.com/ayunis-core/ayunis-core/issues/2036)) ([e9e9630](https://github.com/ayunis-core/ayunis-core/commit/e9e96303617df0206cd4149460f8854c6acf41ff))

## [2.58.1](https://github.com/ayunis-core/ayunis-core/compare/v2.58.0...v2.58.1) (2026-10-21)


### Bug Fixes

* **embeddings:** route mistral embeddings to the global endpoint while eu lists no embedding models (AYC-1395) ([#2034](https://github.com/ayunis-core/ayunis-core/issues/2034)) ([cb0e0a0](https://github.com/ayunis-core/ayunis-core/commit/cb0e0a0d715a3a5d5129b2723806b805b3d19dbc))

## [2.58.0](https://github.com/ayunis-core/ayunis-core/compare/v2.57.0...v2.58.0) (2026-10-20)


### Features

* **academy:** let admins export the training overview and member confirmations (AYC-671) ([#2012](https://github.com/ayunis-core/ayunis-core/issues/2012)) ([5f88c59](https://github.com/ayunis-core/ayunis-core/commit/5f88c59dbfd354156007593c209b3325bed8a81b))
* **chat:** scope prompt recall to the open thread (AYC-1376) ([#2020](https://github.com/ayunis-core/ayunis-core/issues/2020)) ([13bd823](https://github.com/ayunis-core/ayunis-core/commit/13bd8232602c5ed0e49b29aa0d6adb8a1281989b))


### Bug Fixes

* **artifacts:** keep text colors and highlights in docx export (AYC-1382) ([#2027](https://github.com/ayunis-core/ayunis-core/issues/2027)) ([d708620](https://github.com/ayunis-core/ayunis-core/commit/d70862094b0a136ca74c7f18b5a7e31b31eb68b4))
* **artifacts:** preserve text colors and highlights in the document editor (AYC-1312) ([#2025](https://github.com/ayunis-core/ayunis-core/issues/2025)) ([5ce56cf](https://github.com/ayunis-core/ayunis-core/commit/5ce56cf75d6f40c499dc501840c2cc6582b388e4))
* **auth:** accept api keys only in the authorization header (AYC-1354) ([#2026](https://github.com/ayunis-core/ayunis-core/issues/2026)) ([0a8b212](https://github.com/ayunis-core/ayunis-core/commit/0a8b2124e2a829dcd38718b1287c8bbbabf2f0cc))
* **chat:** apply refreshed defaults to new chat model selection (AYC-1243) ([#2022](https://github.com/ayunis-core/ayunis-core/issues/2022)) ([9464891](https://github.com/ayunis-core/ayunis-core/commit/946489166261d39c2cf648f3942b03bfdd3c061a))
* **chat:** wait for attachment context before sending (AYC-1273) ([#2028](https://github.com/ayunis-core/ayunis-core/issues/2028)) ([228e828](https://github.com/ayunis-core/ayunis-core/commit/228e82823dba375e1dd16a94392888a530c2a9be))
* **images:** normalize mobile photo references before editing (AYC-1306) ([#2024](https://github.com/ayunis-core/ayunis-core/issues/2024)) ([dcdf405](https://github.com/ayunis-core/ayunis-core/commit/dcdf40526632683006ab4053d076bc6a41831257))
* **inference:** keep the idle watchdog alive during silent thinking on anthropic and bedrock (AYC-1318) ([#2023](https://github.com/ayunis-core/ayunis-core/issues/2023)) ([cf3fd64](https://github.com/ayunis-core/ayunis-core/commit/cf3fd643d3f4a62971679db5f7b83f7ec2104873))
* **skills:** use current ui language for ambiguous skill text (AYC-1266) ([#2019](https://github.com/ayunis-core/ayunis-core/issues/2019)) ([cc3a30f](https://github.com/ayunis-core/ayunis-core/commit/cc3a30f223fba02a861532ff6a349386c2696d12))


### Code Refactoring

* **frontend:** route file downloads through saveBlobAs (AYC-000) ([#2013](https://github.com/ayunis-core/ayunis-core/issues/2013)) ([6fc0203](https://github.com/ayunis-core/ayunis-core/commit/6fc02032598d1bd1d0a67fc32fd3cbfe80bdf701))


### Miscellaneous

* **deps-actions:** bump actions/cache from 5 to 6 ([#1998](https://github.com/ayunis-core/ayunis-core/issues/1998)) ([53ae2fb](https://github.com/ayunis-core/ayunis-core/commit/53ae2fb2e00820efa6bac2f90754dc2ca5306e7b))
* **deps-actions:** bump actions/create-github-app-token ([#1996](https://github.com/ayunis-core/ayunis-core/issues/1996)) ([39b6d10](https://github.com/ayunis-core/ayunis-core/commit/39b6d10b372e9ec6e74d3aa7c2d949de8d6b77fb))
* **deps-actions:** bump docker/build-push-action from 6.19.2 to 7.4.0 ([#2000](https://github.com/ayunis-core/ayunis-core/issues/2000)) ([2f8d1ce](https://github.com/ayunis-core/ayunis-core/commit/2f8d1ce1cffc0948c37e782430b0b9cb3cf58b5a))
* **deps-actions:** bump pnpm/action-setup from 4.2.0 to 6.1.0 ([#1999](https://github.com/ayunis-core/ayunis-core/issues/1999)) ([fa4403e](https://github.com/ayunis-core/ayunis-core/commit/fa4403e0ed177304b4ba66c90c40ac41dc767df5))
* **deps-anonymize:** bump fastapi in /ayunis-core-anonymize ([#1995](https://github.com/ayunis-core/ayunis-core/issues/1995)) ([d0395ae](https://github.com/ayunis-core/ayunis-core/commit/d0395aed3110fbc2bf9a739c9ad0108eb168179a))
* **deps-anonymize:** bump pydantic in /ayunis-core-anonymize ([#2004](https://github.com/ayunis-core/ayunis-core/issues/2004)) ([48dc7f7](https://github.com/ayunis-core/ayunis-core/commit/48dc7f7204d11543b87fa1de2dfbe3348f460050))
* **deps-anonymize:** bump torch in /ayunis-core-anonymize ([#1993](https://github.com/ayunis-core/ayunis-core/issues/1993)) ([3846175](https://github.com/ayunis-core/ayunis-core/commit/38461754b0ef53f452cc4a145b123d14f148c0c5))
* **deps-sandbox:** bump numpy in /ayunis-core-code-execution/sandbox ([#1994](https://github.com/ayunis-core/ayunis-core/issues/1994)) ([8341de5](https://github.com/ayunis-core/ayunis-core/commit/8341de50504da89f4fb58df9b94c511925b733e9))
* **deps:** bump the react group across 1 directory with 2 updates ([#2003](https://github.com/ayunis-core/ayunis-core/issues/2003)) ([66744eb](https://github.com/ayunis-core/ayunis-core/commit/66744eb852214c70e5002b1113193a8573e93aec))
* **deps:** bump the tanstack group across 1 directory with 3 updates ([#2005](https://github.com/ayunis-core/ayunis-core/issues/2005)) ([ba49b03](https://github.com/ayunis-core/ayunis-core/commit/ba49b03c2f3c6ba7e6917ecc823833fe70784551))
* **deps:** bump ts-jest from 29.4.14 to 29.4.15 in the typescript group across 1 directory ([#2002](https://github.com/ayunis-core/ayunis-core/issues/2002)) ([f040a1e](https://github.com/ayunis-core/ayunis-core/commit/f040a1e4642a80bec4d672ab5320ddbad39fb83c))

## [2.57.0](https://github.com/ayunis-core/ayunis-core/compare/v2.56.0...v2.57.0) (2026-10-19)


### Features

* **chat:** create downloadable xml json and text files (AYC-925) ([#1973](https://github.com/ayunis-core/ayunis-core/issues/1973)) ([f31a9ed](https://github.com/ayunis-core/ayunis-core/commit/f31a9edce68c0cba9c8b041c160d30968dfe573a))
* **chat:** recall previous prompts with the arrow keys in the composer (AYC-1363) ([#2008](https://github.com/ayunis-core/ayunis-core/issues/2008)) ([3769bfd](https://github.com/ayunis-core/ayunis-core/commit/3769bfd5ef761bf25d56de3846b1f151315a74d5))
* **credit-limits:** add org-wide default personal credit limit (AYC-1166) ([#1859](https://github.com/ayunis-core/ayunis-core/issues/1859)) ([ad30757](https://github.com/ayunis-core/ayunis-core/commit/ad30757e61079048f4b8bb128e363c2cafda0cbe))
* **credit-limits:** show monthly consumption for users on the default limit (AYC-1166) ([#1895](https://github.com/ayunis-core/ayunis-core/issues/1895)) ([69140b6](https://github.com/ayunis-core/ayunis-core/commit/69140b6673517de8d71e28845a0d327de1157f9b))
* **models:** require a context window size for language models (AYC-1257) ([#1923](https://github.com/ayunis-core/ayunis-core/issues/1923)) ([d83c594](https://github.com/ayunis-core/ayunis-core/commit/d83c594a547eed5d690613f820464e2c2c9063f8))
* **orgs:** show lifecycle status counts under the super-admin org search (AYC-1369) ([#2010](https://github.com/ayunis-core/ayunis-core/issues/2010)) ([c312fac](https://github.com/ayunis-core/ayunis-core/commit/c312fac6adb954a7eab2fc457ec984a8baec403a))


### Bug Fixes

* **api:** regenerate request endpoint templates for credit-limit routes (AYC-000) ([#2016](https://github.com/ayunis-core/ayunis-core/issues/2016)) ([4d3d374](https://github.com/ayunis-core/ayunis-core/commit/4d3d374777882786deb0780075ac3033f5817eda))
* **auth:** resolve client ips through explicit proxy trust (AYC-1353) ([#2014](https://github.com/ayunis-core/ayunis-core/issues/2014)) ([35b4f34](https://github.com/ayunis-core/ayunis-core/commit/35b4f34ee9b279f108a0d4fa8dcc71b895a6c212))
* **observability:** classify frontend api failures safely (AYC-1356) ([#2011](https://github.com/ayunis-core/ayunis-core/issues/2011)) ([805de4c](https://github.com/ayunis-core/ayunis-core/commit/805de4c663951ccf2262402c74f57be9104a500a))
* **observability:** isolate chat stream latency from web alerts (AYC-1123) ([#1917](https://github.com/ayunis-core/ayunis-core/issues/1917)) ([9166601](https://github.com/ayunis-core/ayunis-core/commit/9166601a8396169c0448f59072f98a533a2b2887))
* **retrieval:** reuse pdf extraction within chat requests (AYC-1348) ([#2009](https://github.com/ayunis-core/ayunis-core/issues/2009)) ([c063c48](https://github.com/ayunis-core/ayunis-core/commit/c063c4857445ee31b3b50e7eef896ce8ec0225dc))


### Miscellaneous

* **deps:** bump the radix group with 18 updates ([#2006](https://github.com/ayunis-core/ayunis-core/issues/2006)) ([9f2d986](https://github.com/ayunis-core/ayunis-core/commit/9f2d986ede13cf05561727a9b53cc72e896ed935))


### CI/CD

* **deps:** make lockfile dedupe check deterministic (AYC-000) ([#2015](https://github.com/ayunis-core/ayunis-core/issues/2015)) ([b97ff5c](https://github.com/ayunis-core/ayunis-core/commit/b97ff5c57497ff940d06de0bafd976c7e74adcbb))

## [2.56.0](https://github.com/ayunis-core/ayunis-core/compare/v2.55.0...v2.56.0) (2026-10-16)


### Features

* **academy:** require a minimum time on each video page before confirming a chapter (AYC-913) ([#1945](https://github.com/ayunis-core/ayunis-core/issues/1945)) ([144c73a](https://github.com/ayunis-core/ayunis-core/commit/144c73afdb3df17605e2b09287a0470e91f594bf))
* **orgs:** replace super-admin org badges with one lifecycle status (AYC-1311) ([#1974](https://github.com/ayunis-core/ayunis-core/issues/1974)) ([104a7e4](https://github.com/ayunis-core/ayunis-core/commit/104a7e4d482af3d8dae3052184cb7399f9bf81c8))
* **orgs:** show the derived lifecycle status on the super-admin org detail page (AYC-1319) ([#1976](https://github.com/ayunis-core/ayunis-core/issues/1976)) ([1b90e02](https://github.com/ayunis-core/ayunis-core/commit/1b90e02c06b86eb51bf2d19b7e6a3446b8f980a2))


### Bug Fixes

* **app:** keep startup loading feedback and add a deploy-restart banner (AYC-1186) ([#1991](https://github.com/ayunis-core/ayunis-core/issues/1991)) ([102678d](https://github.com/ayunis-core/ayunis-core/commit/102678d8984f630bb329e489952b2fb5d8e78e3a))
* **models:** hide anonymous-only toggle for non-language models (AYC-1352) ([#1992](https://github.com/ayunis-core/ayunis-core/issues/1992)) ([fb272e9](https://github.com/ayunis-core/ayunis-core/commit/fb272e9cf32ac3407da66a41f05eed6ddfc62d91))
* **runs:** abort runs whose thread is deleted while persisting PII masks (AYC-1343) ([#1988](https://github.com/ayunis-core/ayunis-core/issues/1988)) ([b6e3433](https://github.com/ayunis-core/ayunis-core/commit/b6e3433c245c02b45ab8de54a195613dc33775e5))
* **spreadsheet:** write grid clipboard synchronously and keep cut data on failure (AYC-1162) ([#1916](https://github.com/ayunis-core/ayunis-core/issues/1916)) ([dc59526](https://github.com/ayunis-core/ayunis-core/commit/dc5952604e7e1cfee19036048b2d8430e1313f63))
* **usage:** keep team management available when user usage is hidden (AYC-1342) ([#1987](https://github.com/ayunis-core/ayunis-core/issues/1987)) ([ce29a57](https://github.com/ayunis-core/ayunis-core/commit/ce29a573655294bf43c8dafcd8832e646c8c0827))

## [2.55.0](https://github.com/ayunis-core/ayunis-core/compare/v2.54.0...v2.55.0) (2026-10-15)


### Features

* **frontend:** add copy buttons for oauth callback uris and sso ids (AYC-000) ([#1957](https://github.com/ayunis-core/ayunis-core/issues/1957)) ([cabf969](https://github.com/ayunis-core/ayunis-core/commit/cabf9696d73837dbd84ed5505157ca09bb022392))
* **super-admin:** add copy button for the org id on the org detail page (AYC-000) ([#1955](https://github.com/ayunis-core/ayunis-core/issues/1955)) ([d575c39](https://github.com/ayunis-core/ayunis-core/commit/d575c39933a8b4ba6303a093133cdad766e370c1))


### Bug Fixes

* **agent-runtime:** retry rate limits with retry-after up to 30 s and spread the wait (AYC-1268) ([#1965](https://github.com/ayunis-core/ayunis-core/issues/1965)) ([a054ad2](https://github.com/ayunis-core/ayunis-core/commit/a054ad26532cef0d2e4f11fc2aa6245de85f746f))
* **logger:** emit safe error classifications and diagnostic summaries (AYC-1246) ([#1905](https://github.com/ayunis-core/ayunis-core/issues/1905)) ([8c434d4](https://github.com/ayunis-core/ayunis-core/commit/8c434d474f7872f3f83d15a3d216fd64f9447f4e))
* **runs:** classify truncated tool calls as a client error with a clear toast (AYC-1315) ([#1968](https://github.com/ayunis-core/ayunis-core/issues/1968)) ([facca01](https://github.com/ayunis-core/ayunis-core/commit/facca0149982d1fd500f03913743f298fefd4233))
* **runs:** stop reporting consumer-ended calls and empty responses as runtime failures (AYC-1308) ([#1969](https://github.com/ayunis-core/ayunis-core/issues/1969)) ([5a11330](https://github.com/ayunis-core/ayunis-core/commit/5a1133068d5d7bdd0e96a238b5a69e910a80378d))


### Code Refactoring

* **models:** read the Retry-After cap from the agent-runtime default on every inference path (AYC-1268) ([#1980](https://github.com/ayunis-core/ayunis-core/issues/1980)) ([f96c54f](https://github.com/ayunis-core/ayunis-core/commit/f96c54f355f9a9112512319f63b81a9c015f2bb5))


### Documentation

* add security policy with vulnerability reporting contact (AYC-000) ([#1958](https://github.com/ayunis-core/ayunis-core/issues/1958)) ([aa10d4a](https://github.com/ayunis-core/ayunis-core/commit/aa10d4a4a8b23be26ed907adc62c7278a91f05d8))

## [2.54.0](https://github.com/ayunis-core/ayunis-core/compare/v2.53.0...v2.54.0) (2026-10-14)


### Features

* **anonymization:** anonymize long inputs as parallel overlapping chunks (AYC-1254) ([#1948](https://github.com/ayunis-core/ayunis-core/issues/1948)) ([0e58a36](https://github.com/ayunis-core/ayunis-core/commit/0e58a36b13e2c232f921c70b87ea51dfb552dd0c))
* **api-keys:** rename API keys and add a description (AYC-000) ([#1798](https://github.com/ayunis-core/ayunis-core/issues/1798)) ([1f082a3](https://github.com/ayunis-core/ayunis-core/commit/1f082a3b2f253ef973faec8b1ac7fa18d96a042f))
* **invites:** allow super admins to manage organization invites (AYC-152) ([#1950](https://github.com/ayunis-core/ayunis-core/issues/1950)) ([0498b4d](https://github.com/ayunis-core/ayunis-core/commit/0498b4d77044f4ba05fd0d06104c3470ec0de330))
* **observability:** add bullmq metrics and alerts (AYC-1038) ([#1946](https://github.com/ayunis-core/ayunis-core/issues/1946)) ([7bd2313](https://github.com/ayunis-core/ayunis-core/commit/7bd231325a14e9c82cd6b5818239dba94d62f7da))
* **observability:** group super-admin and openai-compat traffic in appsignal namespaces (AYC-1271) ([#1943](https://github.com/ayunis-core/ayunis-core/issues/1943)) ([5cc76bf](https://github.com/ayunis-core/ayunis-core/commit/5cc76bfe24d653980413336fca103fdaa0a11b4e))
* **orgs:** filter super-admin organizations by paying status (AYC-1141) ([#1940](https://github.com/ayunis-core/ayunis-core/issues/1940)) ([5ebe46d](https://github.com/ayunis-core/ayunis-core/commit/5ebe46d0bb4405a671526a0d3eb630bb6253a2f6))
* **orgs:** mark paying organizations in the super-admin list (AYC-1141) ([#1941](https://github.com/ayunis-core/ayunis-core/issues/1941)) ([17f0930](https://github.com/ayunis-core/ayunis-core/commit/17f09303206ba905ca9dcfac92dec64d4cd2d42c))


### Bug Fixes

* **anonymization:** let token-exact detections win over name detections that cross them (AYC-1254) ([#1949](https://github.com/ayunis-core/ayunis-core/issues/1949)) ([21e9d15](https://github.com/ayunis-core/ayunis-core/commit/21e9d157b6995b7c31abb7753ff341cc3d9b04fa))
* **api:** stop reporting malformed client JSON as server errors (AYC-1226) ([#1908](https://github.com/ayunis-core/ayunis-core/issues/1908)) ([5897a1e](https://github.com/ayunis-core/ayunis-core/commit/5897a1e314c1b67602f21a9274c7b724960d9483))
* **chat:** explain oversized chat uploads before sending them (AYC-1034) ([#1952](https://github.com/ayunis-core/ayunis-core/issues/1952)) ([c615586](https://github.com/ayunis-core/ayunis-core/commit/c615586c0308216b6e67f27268ed271283afdf68))
* **chat:** pin new-chat gradient blobs to a fixed height (AYC-1133) ([#1822](https://github.com/ayunis-core/ayunis-core/issues/1822)) ([57b3f8b](https://github.com/ayunis-core/ayunis-core/commit/57b3f8b5c669e67f8553d1d0ed4915ff9105248b))
* **frontend:** ignore outlook safe links scanner rejections (AYC-1173) ([#1911](https://github.com/ayunis-core/ayunis-core/issues/1911)) ([a48855d](https://github.com/ayunis-core/ayunis-core/commit/a48855d6806b6da8b56df534ee164ea9d81e3caf))
* **frontend:** ignore wallet-injected window.ethereum errors (AYC-1207) ([#1909](https://github.com/ayunis-core/ayunis-core/issues/1909)) ([61c3f3f](https://github.com/ayunis-core/ayunis-core/commit/61c3f3fe9ecb78f71a0626fb7e792cec287d704c))
* **invites:** scope invite deletion and resend to the admin's organization (AYC-1245) ([#1944](https://github.com/ayunis-core/ayunis-core/issues/1944)) ([392ad43](https://github.com/ayunis-core/ayunis-core/commit/392ad43d686008b88b5b899a729dee2f5b91bdf5))
* **mcp:** classify non-json oauth http error responses (AYC-1155) ([#1939](https://github.com/ayunis-core/ayunis-core/issues/1939)) ([168b4ea](https://github.com/ayunis-core/ayunis-core/commit/168b4ea913d7c5586ea75d4d46d5e4a7fa6cb074))
* **models:** answer unpaired tool calls before history reaches a provider (AYC-1259) ([#1927](https://github.com/ayunis-core/ayunis-core/issues/1927)) ([e199f15](https://github.com/ayunis-core/ayunis-core/commit/e199f15da94e568ca8be45ed721534788f00ca03))
* **models:** retry rate-limited inference once after retry-after (AYC-1208) ([#1907](https://github.com/ayunis-core/ayunis-core/issues/1907)) ([608b219](https://github.com/ayunis-core/ayunis-core/commit/608b219eafa768e1f092ff544808ca33042219fa))
* **retrievers:** log upstream diagnostics for Mistral OCR failures (AYC-1115) ([#1918](https://github.com/ayunis-core/ayunis-core/issues/1918)) ([83cd787](https://github.com/ayunis-core/ayunis-core/commit/83cd787b97c31060650990063a1ced67547f5e1b))
* **runs:** keep model requests within the provider's limits (AYC-1255) ([#1920](https://github.com/ayunis-core/ayunis-core/issues/1920)) ([fe56863](https://github.com/ayunis-core/ayunis-core/commit/fe568632b56819febe28c0d128673ed31f67e849))
* **runs:** only roll back messages the failed run persisted (AYC-1259) ([#1926](https://github.com/ayunis-core/ayunis-core/issues/1926)) ([ca2523e](https://github.com/ayunis-core/ayunis-core/commit/ca2523e7eeb2b52d7d17587dd2e27c919317284d))
* **runs:** run one message at a time per thread (AYC-1259) ([#1928](https://github.com/ayunis-core/ayunis-core/issues/1928)) ([d7f6661](https://github.com/ayunis-core/ayunis-core/commit/d7f6661b30cbb959f50cca69f93bd95199dd6f88))
* **subscriptions:** clarify replacement action copy (AYC-1158) ([#1848](https://github.com/ayunis-core/ayunis-core/issues/1848)) ([2e2239e](https://github.com/ayunis-core/ayunis-core/commit/2e2239e081fcb9e6fece569965f943529902ef0e))


### Tests

* **agent-runtime:** pin the idle-stall retry budget for silent providers (AYC-1157) ([#1914](https://github.com/ayunis-core/ayunis-core/issues/1914)) ([cded851](https://github.com/ayunis-core/ayunis-core/commit/cded851a58e04b77ff601e584213e365f3d49ee3))


### Miscellaneous

* **deps:** migrate the frontend to vite 8 (AYC-000) ([#1951](https://github.com/ayunis-core/ayunis-core/issues/1951)) ([4509f1c](https://github.com/ayunis-core/ayunis-core/commit/4509f1c6dfb4e4fe79711011de2ba9e4a63d6ef6))


### CI/CD

* **codeowners:** request reviews only for entity and record files (AYC-000) ([#1934](https://github.com/ayunis-core/ayunis-core/issues/1934)) ([323f201](https://github.com/ayunis-core/ayunis-core/commit/323f201d29dc400fe8f8e724ce7aa9db560485cc))
* **deps:** bump actions/cache to v5 for the node 24 runtime (AYC-000) ([#1954](https://github.com/ayunis-core/ayunis-core/issues/1954)) ([0ea8079](https://github.com/ayunis-core/ayunis-core/commit/0ea80793ad8e9ceb6636f8e95842e70e81ab48d6))

## [2.53.0](https://github.com/ayunis-core/ayunis-core/compare/v2.52.0...v2.53.0) (2026-10-13)


### Features

* **chat:** show line numbers on multi-line code blocks (AYC-1248) ([#1932](https://github.com/ayunis-core/ayunis-core/issues/1932)) ([042de1c](https://github.com/ayunis-core/ayunis-core/commit/042de1ccf267e2b80c7b2777fff771f078c6378b))
* **images:** support transparent backgrounds in generated images (AYC-1042) ([#1929](https://github.com/ayunis-core/ayunis-core/issues/1929)) ([e94febc](https://github.com/ayunis-core/ayunis-core/commit/e94febc5087080082b3d0cd1ad58155e00d17ec0))
* **invites:** assign invited users to teams (AYC-1189) ([#1933](https://github.com/ayunis-core/ayunis-core/issues/1933)) ([320fbe5](https://github.com/ayunis-core/ayunis-core/commit/320fbe56247bad94db178cb2809649fe23404c9c))
* **orgs:** search super-admin organizations by organization id (AYC-1141) ([#1937](https://github.com/ayunis-core/ayunis-core/issues/1937)) ([fd0b17b](https://github.com/ayunis-core/ayunis-core/commit/fd0b17b04fbcd52750421952cb6f5668ea674ec7))
* **sources:** extract attachment content from uploaded emails (AYC-1002) ([#1894](https://github.com/ayunis-core/ayunis-core/issues/1894)) ([258b9ef](https://github.com/ayunis-core/ayunis-core/commit/258b9ef7787c9a6990132e4388ffb856db055ff6))
* **usage:** show usage per API key in the usage dashboard (AYC-1262) ([#1770](https://github.com/ayunis-core/ayunis-core/issues/1770)) ([f54b3a2](https://github.com/ayunis-core/ayunis-core/commit/f54b3a26ad116968ad699efeed4feef95f19754f))


### Bug Fixes

* **anonymize:** expire idle keep-alive sockets before the service closes them (AYC-1171) ([#1915](https://github.com/ayunis-core/ayunis-core/issues/1915)) ([1b4df45](https://github.com/ayunis-core/ayunis-core/commit/1b4df45929f8c83ed77d5107b7bc6203df29c33e))
* **mcp:** point users at the administrator when an oauth server misbehaves (AYC-1155) ([#1935](https://github.com/ayunis-core/ayunis-core/issues/1935)) ([1b54478](https://github.com/ayunis-core/ayunis-core/commit/1b5447837f8e72746af527a5e56c2cfd7ed3518c))
* **mcp:** report non-json oauth responses during authorization (AYC-1155) ([#1912](https://github.com/ayunis-core/ayunis-core/issues/1912)) ([fc8e3d3](https://github.com/ayunis-core/ayunis-core/commit/fc8e3d39cc0aab2d1717fc1fa789e8334dd17173))
* **observability:** report the cause of recovered React render errors (AYC-1206) ([#1879](https://github.com/ayunis-core/ayunis-core/issues/1879)) ([fd643bf](https://github.com/ayunis-core/ayunis-core/commit/fd643bf79cd7d6592b949bef22287ccf95902a6f))
* **retrievers:** enforce page limits after office conversion (AYC-1247) ([#1925](https://github.com/ayunis-core/ayunis-core/issues/1925)) ([1f9d941](https://github.com/ayunis-core/ayunis-core/commit/1f9d941808caa52b31c77dd30b10e7331bc4a6ea))
* **runs:** keep rate-limited stream failures out of usage accounting (AYC-1163) ([#1913](https://github.com/ayunis-core/ayunis-core/issues/1913)) ([edec670](https://github.com/ayunis-core/ayunis-core/commit/edec67077f8ca9e060b04437c607449eac30fb73))
* **runs:** log rejected model calls with recovery diagnostics (AYC-1164) ([#1919](https://github.com/ayunis-core/ayunis-core/issues/1919)) ([7aa2581](https://github.com/ayunis-core/ayunis-core/commit/7aa2581ca79f5ef8be798ba64dbdf71ae7ea015e))
* **sso:** log which Zitadel broker request failed in transport (AYC-1227) ([#1910](https://github.com/ayunis-core/ayunis-core/issues/1910)) ([dc38012](https://github.com/ayunis-core/ayunis-core/commit/dc380129bdc914b937488e7f5fa2026296b169d7))


### Code Refactoring

* **auth:** adopt isSuperAdmin for remaining request checks (AYC-1241) ([#1938](https://github.com/ayunis-core/ayunis-core/issues/1938)) ([d054684](https://github.com/ayunis-core/ayunis-core/commit/d054684802eeb93aab0a554c5fb41f85c284e820))


### Miscellaneous

* **deps-actions:** bump actions/download-artifact from 4 to 8 ([#1899](https://github.com/ayunis-core/ayunis-core/issues/1899)) ([60cbbaa](https://github.com/ayunis-core/ayunis-core/commit/60cbbaaf4c7f34db9669739edef18e08b8008a79))
* **deps-actions:** bump actions/upload-artifact from 4 to 7 ([#1898](https://github.com/ayunis-core/ayunis-core/issues/1898)) ([0d57c2a](https://github.com/ayunis-core/ayunis-core/commit/0d57c2a3c0ce2b994e4415b71759029bce0ff9b9))
* **deps-actions:** bump docker/setup-buildx-action ([#1712](https://github.com/ayunis-core/ayunis-core/issues/1712)) ([2330888](https://github.com/ayunis-core/ayunis-core/commit/2330888d46b3d1a6bd397f1f9bb726fe02cb58d6))
* **deps-anonymize:** bump pydantic in /ayunis-core-anonymize ([#1594](https://github.com/ayunis-core/ayunis-core/issues/1594)) ([caaaeae](https://github.com/ayunis-core/ayunis-core/commit/caaaeae926358bffa8ae4dd0d2a39c272a8e9444))
* **deps-anonymize:** bump torch in /ayunis-core-anonymize ([#1711](https://github.com/ayunis-core/ayunis-core/issues/1711)) ([c21b5df](https://github.com/ayunis-core/ayunis-core/commit/c21b5dfbb4bf736e0f229c5bef5effa005fac27d))
* **deps:** bump @eslint/js to 10 across workspace packages (AYC-000) ([#1846](https://github.com/ayunis-core/ayunis-core/issues/1846)) ([9d824a8](https://github.com/ayunis-core/ayunis-core/commit/9d824a8b293c84a1c9487378caf669816c05645c))
* **deps:** bump lucide-react from 0.476.0 to 1.55.0 ([#1670](https://github.com/ayunis-core/ayunis-core/issues/1670)) ([26339c6](https://github.com/ayunis-core/ayunis-core/commit/26339c6a4b11c7d3cd204e66f3d4a6e0f292f8f3))
* **deps:** bump mjml and @types/mjml ([#1715](https://github.com/ayunis-core/ayunis-core/issues/1715)) ([1235f4a](https://github.com/ayunis-core/ayunis-core/commit/1235f4a2829fa2b9b372f41ded03cb7f8ecfe5da))
* **deps:** bump react-syntax-highlighter from 15.6.6 to 16.1.2 ([#1669](https://github.com/ayunis-core/ayunis-core/issues/1669)) ([d467d86](https://github.com/ayunis-core/ayunis-core/commit/d467d867974f38ccf692ebaf443736fa8ec6459e))
* **deps:** bump the radix group with 18 updates ([#1902](https://github.com/ayunis-core/ayunis-core/issues/1902)) ([54445fc](https://github.com/ayunis-core/ayunis-core/commit/54445fcc8d087b74743e1dd6335132e7809a86fe))
* **deps:** bump the react group across 1 directory with 4 updates ([#1900](https://github.com/ayunis-core/ayunis-core/issues/1900)) ([1225152](https://github.com/ayunis-core/ayunis-core/commit/12251527de1f6d5627999a74342210f791aa4175))
* **deps:** bump the tanstack group across 1 directory with 4 updates ([#1901](https://github.com/ayunis-core/ayunis-core/issues/1901)) ([d2eb9ed](https://github.com/ayunis-core/ayunis-core/commit/d2eb9edd498dd8a145d22392b65d80fefa2dffe9))
* **deps:** bump the testing group across 1 directory with 2 updates ([#1897](https://github.com/ayunis-core/ayunis-core/issues/1897)) ([c1be542](https://github.com/ayunis-core/ayunis-core/commit/c1be5427ec2bb4a6bf89e73fc4dab9fe28b738d4))
* **deps:** bump the typescript group across 1 directory with 2 updates (AYC-000) ([#1896](https://github.com/ayunis-core/ayunis-core/issues/1896)) ([234240b](https://github.com/ayunis-core/ayunis-core/commit/234240b613be369b53629bf93572e31eb02e94ad))
* **deps:** patch critical transitive advisories (AYC-000) ([#1904](https://github.com/ayunis-core/ayunis-core/issues/1904)) ([c79b9cd](https://github.com/ayunis-core/ayunis-core/commit/c79b9cdf0417b7dba93ac17342e0b1f9a9b24543))
* **observability:** log backend startup phase durations (AYC-1186) ([#1922](https://github.com/ayunis-core/ayunis-core/issues/1922)) ([34dd605](https://github.com/ayunis-core/ayunis-core/commit/34dd60539942bf1ac83b58dea94f1fd42821edbf))
* **skills:** add scalability-review agent skill (AYC-000) ([#1924](https://github.com/ayunis-core/ayunis-core/issues/1924)) ([dd37cd7](https://github.com/ayunis-core/ayunis-core/commit/dd37cd7d4de7b1b2272e6cc362a3166cd224dd15))
* **skills:** sync code-review from agentfiles store (AYC-000) ([#1931](https://github.com/ayunis-core/ayunis-core/issues/1931)) ([442ee3e](https://github.com/ayunis-core/ayunis-core/commit/442ee3ee8123777d09b4215be7e53d8548cde4a9))


### CI/CD

* **deps:** auto-dedupe dependabot lockfiles and gate dedupe locally (AYC-000) ([#1936](https://github.com/ayunis-core/ayunis-core/issues/1936)) ([9b554d1](https://github.com/ayunis-core/ayunis-core/commit/9b554d1b96fbdfa6d6c093576facd6c0451761f4))

## [2.52.0](https://github.com/ayunis-core/ayunis-core/compare/v2.51.1...v2.52.0) (2026-10-12)


### Features

* **usage:** allow organisations to hide individual usage (AYC-1195) ([#1893](https://github.com/ayunis-core/ayunis-core/issues/1893)) ([306d6c4](https://github.com/ayunis-core/ayunis-core/commit/306d6c473986ddfe0444d85e42d6681da9cc548e))


### Bug Fixes

* **agent-runtime:** clone errors with getter-only names without throwing (AYC-1233) ([#1888](https://github.com/ayunis-core/ayunis-core/issues/1888)) ([ecac04d](https://github.com/ayunis-core/ayunis-core/commit/ecac04d81d4086fed2ea3219a873f5baf8389232))
* **anonymize:** drop queued analyses the caller has already abandoned (AYC-1225) ([#1891](https://github.com/ayunis-core/ayunis-core/issues/1891)) ([2072455](https://github.com/ayunis-core/ayunis-core/commit/2072455bd5eec2a1372565704ef1eb5e3ef77d4e))
* **cleanup:** keep the nightly sessions and stale thread source cleanups inside the statement timeout (AYC-1237) ([#1903](https://github.com/ayunis-core/ayunis-core/issues/1903)) ([cb76cb8](https://github.com/ayunis-core/ayunis-core/commit/cb76cb8ce738fd959e0a365feff216620ffc357e))
* **mcp:** report unreachable servers during oauth authorization (AYC-1234) ([#1889](https://github.com/ayunis-core/ayunis-core/issues/1889)) ([96de31d](https://github.com/ayunis-core/ayunis-core/commit/96de31df6598b6543e398379841bc4923c564b24))
* **mistral:** route mistral sdk clients to the eu region (AYC-000) ([#1873](https://github.com/ayunis-core/ayunis-core/issues/1873)) ([245c98f](https://github.com/ayunis-core/ayunis-core/commit/245c98f2cc9600bc1350cd74ac35e32e2320dc48))
* **runs:** log bounded upstream messages for provider rejections (AYC-1235) ([#1892](https://github.com/ayunis-core/ayunis-core/issues/1892)) ([b0125e7](https://github.com/ayunis-core/ayunis-core/commit/b0125e7ca1561db943d094e8a87fd88add913462))
* **runs:** log output visibility for terminal provider failures (AYC-1236) ([#1890](https://github.com/ayunis-core/ayunis-core/issues/1890)) ([ca2c259](https://github.com/ayunis-core/ayunis-core/commit/ca2c259a715e8d6c4bb9f15fb0570d17d96615f2))


### Code Refactoring

* **auth:** read roles only through a user context (AYC-85) ([#1852](https://github.com/ayunis-core/ayunis-core/issues/1852)) ([7d3fd84](https://github.com/ayunis-core/ayunis-core/commit/7d3fd84bf74b0f17c31135336b635298aa4420f4))


### Documentation

* **deploy:** point internal and production deploys at ayunis-infra (AYC-1186) ([#1886](https://github.com/ayunis-core/ayunis-core/issues/1886)) ([1ff4776](https://github.com/ayunis-core/ayunis-core/commit/1ff47766ac55e4dc678d8104ff876033b8e9629c))

## [2.51.1](https://github.com/ayunis-core/ayunis-core/compare/v2.51.0...v2.51.1) (2026-10-11)


### Bug Fixes

* **frontend:** add a header comment to robots.txt (AYC-000) ([#1885](https://github.com/ayunis-core/ayunis-core/issues/1885)) ([95fb974](https://github.com/ayunis-core/ayunis-core/commit/95fb9747989c2a1095462c9158ade584fc0c908e))


### CI/CD

* **deploy:** remove the manual production deploy to the old server (AYC-1229) ([#1884](https://github.com/ayunis-core/ayunis-core/issues/1884)) ([d6d9587](https://github.com/ayunis-core/ayunis-core/commit/d6d95871ec634d6742f3ba1ff13f1e5c34a982ff))
* **release:** stop deploying releases to the old production server (AYC-855) ([#1882](https://github.com/ayunis-core/ayunis-core/issues/1882)) ([6e4871d](https://github.com/ayunis-core/ayunis-core/commit/6e4871dce571a28c02135b888bbdd990de9e25e0))

## [2.51.0](https://github.com/ayunis-core/ayunis-core/compare/v2.50.1...v2.51.0) (2026-10-09)


### Features

* **academy:** replace quizzes with chapter confirmations (AYC-833) ([#1542](https://github.com/ayunis-core/ayunis-core/issues/1542)) ([9620267](https://github.com/ayunis-core/ayunis-core/commit/9620267a9a194580935f0fde3e1fe33c7edc3411))
* **skills:** add an endpoint that improves a skill's texts (AYC-968) ([#1765](https://github.com/ayunis-core/ayunis-core/issues/1765)) ([f002269](https://github.com/ayunis-core/ayunis-core/commit/f0022695b903056640ff89c0d0b92d1def5da11f))
* **skills:** let Ayunis Core improve a skill's trigger and instructions (AYC-968) ([#1766](https://github.com/ayunis-core/ayunis-core/issues/1766)) ([3520080](https://github.com/ayunis-core/ayunis-core/commit/352008022e531c41d07460d7f240f6cd0ad17f55))


### Bug Fixes

* **api:** retry reads through the deploy restart gap (AYC-1186) ([#1871](https://github.com/ayunis-core/ayunis-core/issues/1871)) ([8a513fd](https://github.com/ayunis-core/ayunis-core/commit/8a513fdf70647934a058c701cedfdfdee58b7445))
* **artifacts:** stop waiting for PDF network idle (AYC-1185) ([#1874](https://github.com/ayunis-core/ayunis-core/issues/1874)) ([0fcdeb1](https://github.com/ayunis-core/ayunis-core/commit/0fcdeb13dc41600adf051946861671a7e538ca6b))
* **auth:** return service unavailable during database outages (AYC-1218) ([#1878](https://github.com/ayunis-core/ayunis-core/issues/1878)) ([3f61763](https://github.com/ayunis-core/ayunis-core/commit/3f61763b882b00e4b499025cd715b366e002751a))
* **deploy:** match the app's theme on the update page (AYC-1186) ([#1876](https://github.com/ayunis-core/ayunis-core/issues/1876)) ([eccfba9](https://github.com/ayunis-core/ayunis-core/commit/eccfba9d702baec51fae340cee1cee7deb665e9a))
* **observability:** drop raw connect timeouts duplicated by classified provider failures (AYC-1212) ([#1880](https://github.com/ayunis-core/ayunis-core/issues/1880)) ([b32cb3e](https://github.com/ayunis-core/ayunis-core/commit/b32cb3ef338c51cd1b493f5890088c87476840ee))


### Code Refactoring

* **quotas:** own paid-call admission and record usage directly (AYC-968) ([#1864](https://github.com/ayunis-core/ayunis-core/issues/1864)) ([fd9f9c2](https://github.com/ayunis-core/ayunis-core/commit/fd9f9c2b3c0cce8c4bfb782029842bf069c99fec))


### Documentation

* **deploy:** document nginx upstream and permission setup for the update page (AYC-1186) ([#1875](https://github.com/ayunis-core/ayunis-core/issues/1875)) ([787c39c](https://github.com/ayunis-core/ayunis-core/commit/787c39c6234db3f2c4b9e584d3b28b0ba59d14fc))


### Miscellaneous

* **runs:** derive the execution path from usage and drop the re-export stubs (AYC-000) ([#1877](https://github.com/ayunis-core/ayunis-core/issues/1877)) ([d7513ae](https://github.com/ayunis-core/ayunis-core/commit/d7513ae97a2137c6962c31014397a56a580bedb7))


### CI/CD

* **deploy:** keep unchanged services running during deploys (AYC-1194) ([#1863](https://github.com/ayunis-core/ayunis-core/issues/1863)) ([932e2e6](https://github.com/ayunis-core/ayunis-core/commit/932e2e6eff8a693ce8ee051c6dfbfdf8043e8ce3))
* **deploy:** serve an auto-reloading update page during app restarts (AYC-1186) ([#1872](https://github.com/ayunis-core/ayunis-core/issues/1872)) ([0f47845](https://github.com/ayunis-core/ayunis-core/commit/0f47845c417409265682515fafa9f1fd7f0bac52))
* **deploy:** start app dependencies before replacing the app (AYC-1186) ([#1870](https://github.com/ayunis-core/ayunis-core/issues/1870)) ([69ffd88](https://github.com/ayunis-core/ayunis-core/commit/69ffd88782603addc836a8afefb0928aa36acf04))

## [2.50.1](https://github.com/ayunis-core/ayunis-core/compare/v2.50.0...v2.50.1) (2026-10-07)


### Bug Fixes

* **anonymization:** classify thread mask failures (AYC-1184) ([#1858](https://github.com/ayunis-core/ayunis-core/issues/1858)) ([b7d04f2](https://github.com/ayunis-core/ayunis-core/commit/b7d04f2be78a8217b85e96d7ef4e837d84777bdd))
* **auth:** keep refresh-token reads on the refresh transaction (AYC-1191) ([#1861](https://github.com/ayunis-core/ayunis-core/issues/1861)) ([6f4cd50](https://github.com/ayunis-core/ayunis-core/commit/6f4cd505940ab8a7edebae99c103d70819d3d0f6))
* **invites:** decode windows-1252 csv uploads in bulk invite (AYC-1190) ([#1867](https://github.com/ayunis-core/ayunis-core/issues/1867)) ([d6167eb](https://github.com/ayunis-core/ayunis-core/commit/d6167eb8dbde3713e1272887a832909454b894bc))
* **invites:** stabilize invite pagination (AYC-1006) ([#1866](https://github.com/ayunis-core/ayunis-core/issues/1866)) ([591e92e](https://github.com/ayunis-core/ayunis-core/commit/591e92ec781306a14b8cbf21c9044d05b7baaedf))
* **models:** fall back to default model in threads when a team model is removed (AYC-1177) ([#1865](https://github.com/ayunis-core/ayunis-core/issues/1865)) ([f59c3a0](https://github.com/ayunis-core/ayunis-core/commit/f59c3a0dffb42c6f56f1fc6c5e2c9c9224b038e9))

## [2.50.0](https://github.com/ayunis-core/ayunis-core/compare/v2.49.0...v2.50.0) (2026-10-06)


### Features

* **spreadsheet:** add undo/redo for unsaved spreadsheet changes (AYC-826) ([#1855](https://github.com/ayunis-core/ayunis-core/issues/1855)) ([631acb8](https://github.com/ayunis-core/ayunis-core/commit/631acb8adffc947188245080509f109b443b1c21))


### Bug Fixes

* **anonymize:** bound GLiNER inference latency (AYC-1182) ([#1853](https://github.com/ayunis-core/ayunis-core/issues/1853)) ([41d7318](https://github.com/ayunis-core/ayunis-core/commit/41d73189aa5547f5d37f94802441ffd4c7ef7b2d))
* **artifacts:** keep paragraph spacing through the document editor (AYC-1135) ([#1851](https://github.com/ayunis-core/ayunis-core/issues/1851)) ([acb597c](https://github.com/ayunis-core/ayunis-core/commit/acb597c2eedc52f998ea8863aa042524654c4778))
* **chat:** skip transcription for empty voice recordings (AYC-1170) ([#1856](https://github.com/ayunis-core/ayunis-core/issues/1856)) ([237f3d2](https://github.com/ayunis-core/ayunis-core/commit/237f3d2521ba39c4ddcb59ee82a4fc1831ac8615))
* **mcp:** report tool-call timeouts as their own incident (AYC-1120) ([#1850](https://github.com/ayunis-core/ayunis-core/issues/1850)) ([4d7dbd1](https://github.com/ayunis-core/ayunis-core/commit/4d7dbd1a5c0446f6b0dc54fe142184759da4d2f8))
* **skills:** say when a skill name is already taken (AYC-968) ([#1767](https://github.com/ayunis-core/ayunis-core/issues/1767)) ([0198850](https://github.com/ayunis-core/ayunis-core/commit/0198850aae10c3c5e9d76a678f6e92c5ce483a3c))


### Documentation

* **auth:** add customer SSO setup guide (AYC-1174) ([#1857](https://github.com/ayunis-core/ayunis-core/issues/1857)) ([82c4d04](https://github.com/ayunis-core/ayunis-core/commit/82c4d0458147d4e51155e5894fe534413d1ce950))

## [2.49.0](https://github.com/ayunis-core/ayunis-core/compare/v2.48.0...v2.49.0) (2026-10-05)


### Features

* **subscriptions:** add overlap recovery workflow (AYC-1158) ([#1839](https://github.com/ayunis-core/ayunis-core/issues/1839)) ([9473785](https://github.com/ayunis-core/ayunis-core/commit/9473785cc41b174cc23d319a2dacba3b5c0d8727))


### Miscellaneous

* **backend:** migrate to NestJS 12 (AYC-1008) ([#1844](https://github.com/ayunis-core/ayunis-core/issues/1844)) ([73ee472](https://github.com/ayunis-core/ayunis-core/commit/73ee472f44ca4da8e7cb87c8baec6756ee17e2d2))

## [2.48.0](https://github.com/ayunis-core/ayunis-core/compare/v2.47.0...v2.48.0) (2026-10-05)


### Features

* **orgs:** archive and delete organisations (AYC-35) ([#1828](https://github.com/ayunis-core/ayunis-core/issues/1828)) ([8122b91](https://github.com/ayunis-core/ayunis-core/commit/8122b914249c6827a04fa2dd86f31efc5f5d524c))


### Bug Fixes

* **AYC-35:** coordinate deletion with processing admission ([#1841](https://github.com/ayunis-core/ayunis-core/issues/1841)) ([fdb0344](https://github.com/ayunis-core/ayunis-core/commit/fdb03447deeca34c84ac4cd89257485f28099f51))
* **inference:** classify statusless provider server faults (AYC-1165) ([#1845](https://github.com/ayunis-core/ayunis-core/issues/1845)) ([120a1db](https://github.com/ayunis-core/ayunis-core/commit/120a1dbf9be1a89fa25bb43cd713af59e03e7055))
* **inference:** honor duration-formatted retry-after from stackit (AYC-1112) ([#1843](https://github.com/ayunis-core/ayunis-core/issues/1843)) ([11d0ca4](https://github.com/ayunis-core/ayunis-core/commit/11d0ca43b01b858f09c1b7f6b298f709aea530ee))
* **models:** return conflict for duplicate org model grants (AYC-1110) ([#1840](https://github.com/ayunis-core/ayunis-core/issues/1840)) ([4fa2cca](https://github.com/ayunis-core/ayunis-core/commit/4fa2cca33e0ce477565768466fcc288e979090d2))


### Miscellaneous

* **deps-actions:** bump actions/checkout from 6.0.3 to 7.0.1 ([#1220](https://github.com/ayunis-core/ayunis-core/issues/1220)) ([7968954](https://github.com/ayunis-core/ayunis-core/commit/7968954ce0c28b19c4d308aa0fedf09183e16cc3))
* **deps-actions:** bump docker/metadata-action from 5.10.0 to 6.2.0 ([#1218](https://github.com/ayunis-core/ayunis-core/issues/1218)) ([6f700cd](https://github.com/ayunis-core/ayunis-core/commit/6f700cd5ac97b26e4ac12afa940b97be25cf4b12))
* **deps:** bump eslint-plugin-sonarjs from 3.0.7 to 4.2.1 ([#1716](https://github.com/ayunis-core/ayunis-core/issues/1716)) ([5c38631](https://github.com/ayunis-core/ayunis-core/commit/5c3863139df446c9b3c649bbd75a6aa42d921daf))

## [2.47.0](https://github.com/ayunis-core/ayunis-core/compare/v2.46.0...v2.47.0) (2026-10-02)


### Features

* **sources:** support uploading outlook .msg files (AYC-1003) ([#1825](https://github.com/ayunis-core/ayunis-core/issues/1825)) ([7ccdb09](https://github.com/ayunis-core/ayunis-core/commit/7ccdb09d1a4885122da1147bc6fa2b44a50a7126))


### Bug Fixes

* **inference:** classify statusless provider rate limits (AYC-1066) ([#1837](https://github.com/ayunis-core/ayunis-core/issues/1837)) ([92c8b08](https://github.com/ayunis-core/ayunis-core/commit/92c8b085de143985954fd377866a54fd6252e65c))
* **sources:** sanitize spreadsheet unicode before persistence (AYC-1106) ([#1834](https://github.com/ayunis-core/ayunis-core/issues/1834)) ([bcb6e56](https://github.com/ayunis-core/ayunis-core/commit/bcb6e56e3c2cb1cd820810f32ce73070ca2c35b2))
* **storage:** classify upload storage failures and retain safe diagnostics (AYC-1109) ([#1835](https://github.com/ayunis-core/ayunis-core/issues/1835)) ([f0e21a3](https://github.com/ayunis-core/ayunis-core/commit/f0e21a3abbe9dff0d611a016767eff6ca914390d))


### Documentation

* **frontend:** guide concise UI copy (AYC-000) ([#1836](https://github.com/ayunis-core/ayunis-core/issues/1836)) ([0d34f16](https://github.com/ayunis-core/ayunis-core/commit/0d34f16d11231900839274667347a0b67a97c480))


### Miscellaneous

* **deps:** patch piscina 4.x prototype-pollution advisory (AYC-000) ([#1832](https://github.com/ayunis-core/ayunis-core/issues/1832)) ([e249924](https://github.com/ayunis-core/ayunis-core/commit/e2499247eb55017f7ae5f92a3e6ade16028efa21))

## [2.46.0](https://github.com/ayunis-core/ayunis-core/compare/v2.45.0...v2.46.0) (2026-10-01)


### Features

* **chat:** search message content alongside titles (AYC-298) ([#1823](https://github.com/ayunis-core/ayunis-core/issues/1823)) ([23c9e34](https://github.com/ayunis-core/ayunis-core/commit/23c9e3407838e5552b48d2b16ae7d05a00a4b90c))


### Bug Fixes

* **chat:** keep undo after paste and transcription (AYC-1024) ([#1816](https://github.com/ayunis-core/ayunis-core/issues/1816)) ([871119f](https://github.com/ayunis-core/ayunis-core/commit/871119f44ad499ab64c50ae43784e1758eba71dd))
* **models:** classify statusless provider rate limits (AYC-1065) ([#1824](https://github.com/ayunis-core/ayunis-core/issues/1824)) ([f785a78](https://github.com/ayunis-core/ayunis-core/commit/f785a787047d5fa66b0d3dacf2334434a7f9adb2))
* **observability:** suppress raw model idle signals (AYC-1064) ([#1819](https://github.com/ayunis-core/ayunis-core/issues/1819)) ([b6926a4](https://github.com/ayunis-core/ayunis-core/commit/b6926a4716d9f45562d052738aa8354e7dd87502))
* **runs:** fall back to the upstream MCP tool name on replay (AYC-1102) ([#1829](https://github.com/ayunis-core/ayunis-core/issues/1829)) ([a4abe2a](https://github.com/ayunis-core/ayunis-core/commit/a4abe2a3b5bbb5fa85a6737189dbca1d6d54485b))
* **tools:** namespace MCP capabilities by integration (AYC-1102) ([#1826](https://github.com/ayunis-core/ayunis-core/issues/1826)) ([af8e760](https://github.com/ayunis-core/ayunis-core/commit/af8e760d7a40085cec34575a7b962e1b6629b2b4))


### Miscellaneous

* **deps:** patch @xhmikosr/decompress path traversal advisory (AYC-000) ([#1827](https://github.com/ayunis-core/ayunis-core/issues/1827)) ([f19d215](https://github.com/ayunis-core/ayunis-core/commit/f19d2156a4b577f1fb51d4062404f3d3266626e8))


### CI/CD

* cache backend lint, parallelize frontend checks, and raise e2e workers (AYC-0000) ([#1757](https://github.com/ayunis-core/ayunis-core/issues/1757)) ([376d75d](https://github.com/ayunis-core/ayunis-core/commit/376d75d8b0e7a91ebb868b12f30db6a9c71982a1))

## [2.45.0](https://github.com/ayunis-core/ayunis-core/compare/v2.44.1...v2.45.0) (2026-09-30)


### Features

* **chat:** add organization default for anonymous mode (AYC-723) ([#1813](https://github.com/ayunis-core/ayunis-core/issues/1813)) ([26c9a45](https://github.com/ayunis-core/ayunis-core/commit/26c9a45dd457fc93118e2f5ba15ec76152439dce))
* **knowledge-bases:** accept csv, excel and ods uploads (AYC-419) ([#1810](https://github.com/ayunis-core/ayunis-core/issues/1810)) ([cea2e48](https://github.com/ayunis-core/ayunis-core/commit/cea2e48b7e642014b85e4a796698e75266437ad5))
* **spreadsheet:** show column letters in grid headers and column manager (AYC-737) ([#1808](https://github.com/ayunis-core/ayunis-core/issues/1808)) ([4a90650](https://github.com/ayunis-core/ayunis-core/commit/4a90650c3fe2fe7690a9fe98b319c458c029c2c0))
* **webhooks:** forward monthly subscription credit updates (AYC-1017) ([#1807](https://github.com/ayunis-core/ayunis-core/issues/1807)) ([bebc5f3](https://github.com/ayunis-core/ayunis-core/commit/bebc5f323759c73fa5ac1a848e825eb408bc8dfd))


### Bug Fixes

* **auth:** recover stale chat sessions (AYC-1043) ([#1806](https://github.com/ayunis-core/ayunis-core/issues/1806)) ([b36adb2](https://github.com/ayunis-core/ayunis-core/commit/b36adb2c02cf5f09ecc454b1ebb0ab734bd5b77d))
* **chat:** remove deleted histories without refresh (AYC-1041) ([#1796](https://github.com/ayunis-core/ayunis-core/issues/1796)) ([ca6b1bb](https://github.com/ayunis-core/ayunis-core/commit/ca6b1bb7faaceb7e2b11494bdd9f45f1b26af634))
* **chat:** render read documents inline (AYC-966) ([#1805](https://github.com/ayunis-core/ayunis-core/issues/1805)) ([14c40b4](https://github.com/ayunis-core/ayunis-core/commit/14c40b49286bcd6ffcd4590e5403992b89232552))
* **persistence:** enroll repositories in cls transactions (AYC-496) ([#1811](https://github.com/ayunis-core/ayunis-core/issues/1811)) ([12467fd](https://github.com/ayunis-core/ayunis-core/commit/12467fde537cc88d8b454bdac784d0877d3c09ab))
* **users:** show invite statuses as badges (AYC-286) ([#1803](https://github.com/ayunis-core/ayunis-core/issues/1803)) ([bef793e](https://github.com/ayunis-core/ayunis-core/commit/bef793e8f7d93d3576b73ccf68386fab8e713cd1))


### Documentation

* **frontend:** document behavior hook placement (AYC-937) ([#1660](https://github.com/ayunis-core/ayunis-core/issues/1660)) ([e6d3b37](https://github.com/ayunis-core/ayunis-core/commit/e6d3b37dfaaaf3a28acd63ca5f7d7ca556032a2a))

## [2.44.1](https://github.com/ayunis-core/ayunis-core/compare/v2.44.0...v2.44.1) (2026-09-29)


### Bug Fixes

* **letterheads:** commit removal before storage cleanup (AYC-1062) ([#1792](https://github.com/ayunis-core/ayunis-core/issues/1792)) ([02b01be](https://github.com/ayunis-core/ayunis-core/commit/02b01bea2cb9552f91ee3000fb95503ffaa84771))
* **mcp:** retain timeout operation diagnostics (AYC-1063) ([#1793](https://github.com/ayunis-core/ayunis-core/issues/1793)) ([2ee9e1e](https://github.com/ayunis-core/ayunis-core/commit/2ee9e1e0ea3debdce2165091b4c64ca929e73e7c))
* **observability:** suppress classified socket duplicates (AYC-997) ([#1790](https://github.com/ayunis-core/ayunis-core/issues/1790)) ([1f6f723](https://github.com/ayunis-core/ayunis-core/commit/1f6f723cfd651dc53266d766c29f615207b6dee3))
* **runs:** recover when research ends without an answer (AYC-1058) ([#1786](https://github.com/ayunis-core/ayunis-core/issues/1786)) ([d42e3c0](https://github.com/ayunis-core/ayunis-core/commit/d42e3c0f8c6f7b131b8862fd42a82bed21c863a2))
* **runs:** retain provider rejection diagnostics (AYC-999) ([#1791](https://github.com/ayunis-core/ayunis-core/issues/1791)) ([ea6e644](https://github.com/ayunis-core/ayunis-core/commit/ea6e644a30b094003d231907fde84ded3a16279c))
* **sources:** keep the collection link when the crawl worker races the url assignment (AYC-1048) ([#1734](https://github.com/ayunis-core/ayunis-core/issues/1734)) ([e6bd093](https://github.com/ayunis-core/ayunis-core/commit/e6bd0938b090d8ebf86d2e874dd4061ee369c521))
* **sources:** recover OCR-rejected PDFs and localize chat failures (AYC-1059) ([#1788](https://github.com/ayunis-core/ayunis-core/issues/1788)) ([baa29af](https://github.com/ayunis-core/ayunis-core/commit/baa29af5f5bbc5e4898f5ff09cc60146680f2282))


### Documentation

* **skills:** tool-agnostic worktrees with &lt;ticket-id&gt;-&lt;slug&gt; naming (AYC-000) ([#1797](https://github.com/ayunis-core/ayunis-core/issues/1797)) ([a9e86dd](https://github.com/ayunis-core/ayunis-core/commit/a9e86dd446cac6d5a6baf6b828607f188dfde795))

## [2.44.0](https://github.com/ayunis-core/ayunis-core/compare/v2.43.0...v2.44.0) (2026-09-28)


### Features

* **api-keys:** move revoked and expired keys into an archive (AYC-000) ([#1771](https://github.com/ayunis-core/ayunis-core/issues/1771)) ([4ef0258](https://github.com/ayunis-core/ayunis-core/commit/4ef02580c00f7fdeb87647d98c77a7567377c611)), closes [#1768](https://github.com/ayunis-core/ayunis-core/issues/1768)
* **chat:** install marketplace skills from the conversation (AYC-1080) ([#1763](https://github.com/ayunis-core/ayunis-core/issues/1763)) ([bc13c22](https://github.com/ayunis-core/ayunis-core/commit/bc13c22118ae3dc73d9c6f92e189c042a69b5b5c))
* **webhooks:** emit first steps progress events (AYC-660) ([#1775](https://github.com/ayunis-core/ayunis-core/issues/1775)) ([9547eed](https://github.com/ayunis-core/ayunis-core/commit/9547eed6146534070c75eed798c0c12be983956b))
* **webhooks:** emit invited user events (AYC-1006) ([#1764](https://github.com/ayunis-core/ayunis-core/issues/1764)) ([81ac661](https://github.com/ayunis-core/ayunis-core/commit/81ac66127005fca9726a96f688c2ab2e3411b514))


### Bug Fixes

* **anonymization:** retry refused connections once fail closed (AYC-958) ([#1784](https://github.com/ayunis-core/ayunis-core/issues/1784)) ([b209190](https://github.com/ayunis-core/ayunis-core/commit/b209190149cce559818896739ffa4148c871401b))
* **app:** stop browsers reusing a stale index.html (AYC-1090) ([#1782](https://github.com/ayunis-core/ayunis-core/issues/1782)) ([215b2fc](https://github.com/ayunis-core/ayunis-core/commit/215b2fc49c86580bef25dd6e06abc2a0e3c2c9b3))
* **docker:** pull minio from a public pinned image (AYC-000) ([#1780](https://github.com/ayunis-core/ayunis-core/issues/1780)) ([2c9b866](https://github.com/ayunis-core/ayunis-core/commit/2c9b8661d22f1fbe3dc3e48e5ccc6a947919b5fe))
* **knowledge-bases:** keep cleanup outside deletion transaction (AYC-898) ([#1787](https://github.com/ayunis-core/ayunis-core/issues/1787)) ([90c48a0](https://github.com/ayunis-core/ayunis-core/commit/90c48a0ce732d2e52907bde00d48e05ab153c0cf))
* **observability:** suppress classified body-timeout duplicates (AYC-948) ([#1783](https://github.com/ayunis-core/ayunis-core/issues/1783)) ([4335148](https://github.com/ayunis-core/ayunis-core/commit/43351484e35059936fb31f2d7b57fc6f3e0538b3))


### Documentation

* **skills:** reconcile agent guidance with agentfiles store (AYC-000) ([#1776](https://github.com/ayunis-core/ayunis-core/issues/1776)) ([c9f0cf9](https://github.com/ayunis-core/ayunis-core/commit/c9f0cf9d1f810d47f5dc8e53dc7290d2cfced53f))


### Miscellaneous

* **features:** remove feature flags for released features (AYC-000) ([#1773](https://github.com/ayunis-core/ayunis-core/issues/1773)) ([f3e58db](https://github.com/ayunis-core/ayunis-core/commit/f3e58db8df0e61187a396d95c0be062ef6ce50fd))

## [2.43.0](https://github.com/ayunis-core/ayunis-core/compare/v2.42.0...v2.43.0) (2026-09-25)


### Features

* **admin-settings:** explain image model availability in the model card (AYC-943) ([#1745](https://github.com/ayunis-core/ayunis-core/issues/1745)) ([81a3323](https://github.com/ayunis-core/ayunis-core/commit/81a3323d4bbbb5a3bbd9a7c89f7373d483a6e058))
* **chat:** explain the long-chat warning and let users dismiss it (AYC-985) ([#1744](https://github.com/ayunis-core/ayunis-core/issues/1744)) ([a893158](https://github.com/ayunis-core/ayunis-core/commit/a89315820394e43fcb1f1d05954fe2e652141380))
* **operations:** add protected queue inspection (AYC-1037) ([#1748](https://github.com/ayunis-core/ayunis-core/issues/1748)) ([dec1c6e](https://github.com/ayunis-core/ayunis-core/commit/dec1c6e1259d4631005596e0af9d5e9191c7b89c))


### Bug Fixes

* **analytics:** group dynamic OpenPanel routes (AYC-000) ([#1746](https://github.com/ayunis-core/ayunis-core/issues/1746)) ([dc49f51](https://github.com/ayunis-core/ayunis-core/commit/dc49f519fc6c099c072cd86081aee450fdff342b))
* **chat:** authorize active knowledge base citations (AYC-1051) ([#1749](https://github.com/ayunis-core/ayunis-core/issues/1749)) ([413b08e](https://github.com/ayunis-core/ayunis-core/commit/413b08e0203b78dfefc43a5a1b3264b13112c822))
* **chat:** bundle GeoJSON map worker dependencies (AYC-866) ([#1747](https://github.com/ayunis-core/ayunis-core/issues/1747)) ([20bdb8c](https://github.com/ayunis-core/ayunis-core/commit/20bdb8cc0d9bbf0d4d6788b155e2329ce79d814d))
* **retrievers:** preserve web content block boundaries (AYC-1070) ([#1759](https://github.com/ayunis-core/ayunis-core/issues/1759)) ([2aec927](https://github.com/ayunis-core/ayunis-core/commit/2aec927bf334b0d0d8d5b4f32a13f6f549a3af9f))
* **runs:** preserve terminal provider failure context (AYC-946) ([#1753](https://github.com/ayunis-core/ayunis-core/issues/1753)) ([03b8dec](https://github.com/ayunis-core/ayunis-core/commit/03b8decf872d14f661fe04949c4ea62b5662e9cf))
* **storage:** classify missing objects during presigning (AYC-945) ([#1752](https://github.com/ayunis-core/ayunis-core/issues/1752)) ([a20a4d1](https://github.com/ayunis-core/ayunis-core/commit/a20a4d148c7bb0ed4f658dd7928664b883a19e59))
* **subscriptions:** allow selecting next calendar year (AYC-1052) ([#1754](https://github.com/ayunis-core/ayunis-core/issues/1754)) ([c6a9ce4](https://github.com/ayunis-core/ayunis-core/commit/c6a9ce4071fab4c701a89162fca3268dad79211b))
* **transcriptions:** classify undecodable mistral audio (AYC-996) ([#1751](https://github.com/ayunis-core/ayunis-core/issues/1751)) ([8900e80](https://github.com/ayunis-core/ayunis-core/commit/8900e809a26d351a407d6c94142c5579b8b106e3))


### CI/CD

* restore MinIO-backed checks (AYC-000) ([#1758](https://github.com/ayunis-core/ayunis-core/issues/1758)) ([093902f](https://github.com/ayunis-core/ayunis-core/commit/093902fc765361977b32be7596bc1ed36eed29cf))

## [2.42.0](https://github.com/ayunis-core/ayunis-core/compare/v2.41.0...v2.42.0) (2026-09-23)


### Features

* **analytics:** integrate OpenPanel tracking (AYC-914) ([#1624](https://github.com/ayunis-core/ayunis-core/issues/1624)) ([e981779](https://github.com/ayunis-core/ayunis-core/commit/e9817797d4e4dbed014785da418e9300537c9faf))
* **anonymization:** bulk-add words to the global whitelist (AYC-1030) ([#1731](https://github.com/ayunis-core/ayunis-core/issues/1731)) ([61e0a13](https://github.com/ayunis-core/ayunis-core/commit/61e0a131ac74cedd38dbb83280c866556165cce9))
* **chat:** add clickable source citations (AYC-289) ([#1637](https://github.com/ayunis-core/ayunis-core/issues/1637)) ([ad9d940](https://github.com/ayunis-core/ayunis-core/commit/ad9d94043b947bdb875178021c1507112d0bb9f4))
* **mcp:** enable custom integrations for cloud deployments (AYC-000) ([#1736](https://github.com/ayunis-core/ayunis-core/issues/1736)) ([0fe4ec7](https://github.com/ayunis-core/ayunis-core/commit/0fe4ec7b7ee3b14d462a5744f511651d11dc86fc))
* **onboarding:** add a workspaces category to the getting started steps (AYC-000) ([#1709](https://github.com/ayunis-core/ayunis-core/issues/1709)) ([9ce6895](https://github.com/ayunis-core/ayunis-core/commit/9ce6895310f0c30f4f8412f788af813dbe678535))
* **usage:** enforce credit limits at model call boundaries (AYC-1011) ([#1732](https://github.com/ayunis-core/ayunis-core/issues/1732)) ([5eeb6c0](https://github.com/ayunis-core/ayunis-core/commit/5eeb6c000068f12d3f56faf203e2255b2be9c110))
* **users:** assign teams during CSV import (AYC-286) ([#1735](https://github.com/ayunis-core/ayunis-core/issues/1735)) ([0a0eafb](https://github.com/ayunis-core/ayunis-core/commit/0a0eafb58eaf253638e1332b5915a204c24b1c3c))
* **workspaces:** apply workspaces iteration-1 feedback (AYC-000) ([#1740](https://github.com/ayunis-core/ayunis-core/issues/1740)) ([0d937fc](https://github.com/ayunis-core/ayunis-core/commit/0d937fcc1eddd3c1ef08725cd11a3c522a1d8b0b))


### Bug Fixes

* **admin-settings:** remove credit usage column from credit limits table (AYC-916) ([#1629](https://github.com/ayunis-core/ayunis-core/issues/1629)) ([07fba8c](https://github.com/ayunis-core/ayunis-core/commit/07fba8c6029e1eb4f5b18ea8a77cc94e955928d6))
* **admin-settings:** show credit spend next to limits (AYC-916) ([#1743](https://github.com/ayunis-core/ayunis-core/issues/1743)) ([470a333](https://github.com/ayunis-core/ayunis-core/commit/470a3336b1e446603450a1ca13bab893a5dba676))
* **chat:** re-enable map widget (AYC-827) ([#1741](https://github.com/ayunis-core/ayunis-core/issues/1741)) ([15070cd](https://github.com/ayunis-core/ayunis-core/commit/15070cd5a83a6d4587189c33a9dad67b730915a7))
* **models:** use Azure Responses API for reasoning tools (AYC-519) ([#1739](https://github.com/ayunis-core/ayunis-core/issues/1739)) ([7f039a5](https://github.com/ayunis-core/ayunis-core/commit/7f039a52ff710dd97ea934510660bea94ffe14ed))
* **webhooks:** preserve subscription lifecycle order (AYC-650) ([#1738](https://github.com/ayunis-core/ayunis-core/issues/1738)) ([131ae9b](https://github.com/ayunis-core/ayunis-core/commit/131ae9b2b2b14621dac0b8f3f1f1c743414e3528))

## [2.41.0](https://github.com/ayunis-core/ayunis-core/compare/v2.40.3...v2.41.0) (2026-09-22)


### Features

* **admin:** show organisation subscription history to super admins (AYC-977) ([#1695](https://github.com/ayunis-core/ayunis-core/issues/1695)) ([6a4b6b6](https://github.com/ayunis-core/ayunis-core/commit/6a4b6b65a583b9833a8aeb475af80b1097f09db1))
* **anonymization:** raise whitelist pattern limit to 1000 characters (AYC-951) ([#1730](https://github.com/ayunis-core/ayunis-core/issues/1730)) ([246ebde](https://github.com/ayunis-core/ayunis-core/commit/246ebdedf3b9e941e73f02768d434412d250b38a))
* **workspaces:** add help links to workspace views (AYC-000) ([#1733](https://github.com/ayunis-core/ayunis-core/issues/1733)) ([33f2e83](https://github.com/ayunis-core/ayunis-core/commit/33f2e83a5db79d2a581b82ac3195c2e133af239c))


### Bug Fixes

* **admin-settings:** render credit budget usage link as outline button (AYC-915) ([#1628](https://github.com/ayunis-core/ayunis-core/issues/1628)) ([756fc62](https://github.com/ayunis-core/ayunis-core/commit/756fc62485c492991a38846c33e18084524c8a4d))
* **auth:** direct existing customers to their own administrator on the closed registration screen (AYC-967) ([#1728](https://github.com/ayunis-core/ayunis-core/issues/1728)) ([3bfaec8](https://github.com/ayunis-core/ayunis-core/commit/3bfaec89884f22c2f470a84ab4dad14f70bd2518))
* **chat:** accept audio and markdown files on drag-and-drop (AYC-742) ([#1729](https://github.com/ayunis-core/ayunis-core/issues/1729)) ([0e8b783](https://github.com/ayunis-core/ayunis-core/commit/0e8b783fa98a5bde986ef32ef68f14e525fc5656))
* **chat:** derive context budget from selected model (AYC-1023) ([#1722](https://github.com/ayunis-core/ayunis-core/issues/1722)) ([9237d37](https://github.com/ayunis-core/ayunis-core/commit/9237d37b7fba1256ec225662a0c8cf2782fcd4de))
* **chat:** keep streamed responses in their originating chat (AYC-978) ([#1726](https://github.com/ayunis-core/ayunis-core/issues/1726)) ([6e7900a](https://github.com/ayunis-core/ayunis-core/commit/6e7900af71791227907c55e1d7dc4fa1cfca1d0d))
* **inference:** preserve unsupported MCP tool schemas (AYC-911) ([#1724](https://github.com/ayunis-core/ayunis-core/issues/1724)) ([88e9491](https://github.com/ayunis-core/ayunis-core/commit/88e9491d6a2ef63d7792b202b699033cdc139ca2))
* **models:** make context windows configurable (AYC-1023) ([#1727](https://github.com/ayunis-core/ayunis-core/issues/1727)) ([6a5da49](https://github.com/ayunis-core/ayunis-core/commit/6a5da49cab65388fbd44dd9d65dd3412de2c04a8))
* **rag:** align crawled chunk text coordinates (AYC-541) ([#1725](https://github.com/ayunis-core/ayunis-core/issues/1725)) ([d6459e6](https://github.com/ayunis-core/ayunis-core/commit/d6459e665175862d2e509a86fdc5745dc3e7e38b))
* **rag:** allow long document conversions (AYC-993) ([#1705](https://github.com/ayunis-core/ayunis-core/issues/1705)) ([73dc027](https://github.com/ayunis-core/ayunis-core/commit/73dc02758ef12ac3c8bd5a6f0ac96ace6c4aa6fa))
* **subscriptions:** manage the newest subscription, not the active one (AYC-995) ([#1707](https://github.com/ayunis-core/ayunis-core/issues/1707)) ([af4c17f](https://github.com/ayunis-core/ayunis-core/commit/af4c17f9eac367fb30d55ece7ceb48eedaa46085))
* **workspaces:** align German knowledge terminology (AYC-1020) ([#1720](https://github.com/ayunis-core/ayunis-core/issues/1720)) ([6c8c0c7](https://github.com/ayunis-core/ayunis-core/commit/6c8c0c7e742bc4fabef7dbad517c58b75bf1fb09))
* **workspaces:** keep favorites an explicit user choice (AYC-1016) ([#1718](https://github.com/ayunis-core/ayunis-core/issues/1718)) ([c575427](https://github.com/ayunis-core/ayunis-core/commit/c575427bfd4c2bf27829e9a702df4cc81a821955))


### Code Refactoring

* **context:** centralize required user context access (AYC-992) ([#1706](https://github.com/ayunis-core/ayunis-core/issues/1706)) ([f0c00e8](https://github.com/ayunis-core/ayunis-core/commit/f0c00e8bf6288ecf8bb15e2b1aea20eee7f046bf))


### Miscellaneous

* **deps-sandbox:** bump matplotlib ([#1700](https://github.com/ayunis-core/ayunis-core/issues/1700)) ([61c9d81](https://github.com/ayunis-core/ayunis-core/commit/61c9d815fbf2a68e6e63bbb91579cd97d8b05a72))
* **deps-sandbox:** bump pandas in /ayunis-core-code-execution/sandbox ([#1699](https://github.com/ayunis-core/ayunis-core/issues/1699)) ([490200f](https://github.com/ayunis-core/ayunis-core/commit/490200f412dc373f2caad82d5a0e3ca0ab41c5c1))
* **deps:** bump nodemailer from 7.0.13 to 10.0.10 ([#1702](https://github.com/ayunis-core/ayunis-core/issues/1702)) ([dfe4697](https://github.com/ayunis-core/ayunis-core/commit/dfe46972a6f62c676c3f6aa3d039ce016828f16b))
* **deps:** bump recharts from 2.15.4 to 3.10.1 ([#1703](https://github.com/ayunis-core/ayunis-core/issues/1703)) ([ffa133d](https://github.com/ayunis-core/ayunis-core/commit/ffa133d241acc71cd6dc1c4d112f592c4b9c179c))
* **deps:** hold undici on the major node embeds (AYC-000) ([#1710](https://github.com/ayunis-core/ayunis-core/issues/1710)) ([87d6824](https://github.com/ayunis-core/ayunis-core/commit/87d68245883050eb260a436039943774288ce101))


### CI/CD

* **e2e:** configure seat-based subscription prices (AYC-000) ([#1696](https://github.com/ayunis-core/ayunis-core/issues/1696)) ([0cec120](https://github.com/ayunis-core/ayunis-core/commit/0cec1209f2609cd70f057299a42b29e92559ca68))

## [2.40.3](https://github.com/ayunis-core/ayunis-core/compare/v2.40.2...v2.40.3) (2026-09-17)


### Bug Fixes

* **auth:** restore browser credential autofill on the auth forms (AYC-982) ([#1692](https://github.com/ayunis-core/ayunis-core/issues/1692)) ([4af03ec](https://github.com/ayunis-core/ayunis-core/commit/4af03ec96b0b7591ae3f9898a2f80a3a91e0d2d0))
* **chat:** create skills in the thread workspace (AYC-939) ([#1679](https://github.com/ayunis-core/ayunis-core/issues/1679)) ([99eb2c2](https://github.com/ayunis-core/ayunis-core/commit/99eb2c2f8c7dcbb80d730c49077d880c09f9ea99))


### Documentation

* **agent:** preserve Linear release lifecycle (AYC-000) ([#1689](https://github.com/ayunis-core/ayunis-core/issues/1689)) ([65280ef](https://github.com/ayunis-core/ayunis-core/commit/65280ef20702cf4d3e738431f79bdc654e06b540))


### CI/CD

* **build-images:** stop sourcemap upload failures from blocking staging deploys (AYC-000) ([#1688](https://github.com/ayunis-core/ayunis-core/issues/1688)) ([dcc2323](https://github.com/ayunis-core/ayunis-core/commit/dcc2323aa9cdabd810680c53bacf06b2ac00c2b6))

## [2.40.2](https://github.com/ayunis-core/ayunis-core/compare/v2.40.1...v2.40.2) (2026-09-16)


### Bug Fixes

* **letterheads:** surface loading and timeout states in the margin preview (AYC-711) ([#1682](https://github.com/ayunis-core/ayunis-core/issues/1682)) ([74e6322](https://github.com/ayunis-core/ayunis-core/commit/74e632276559407fa3492df347cec2a58902a333))
* **sources:** start PDF timeout after queue pickup (AYC-975) ([#1685](https://github.com/ayunis-core/ayunis-core/issues/1685)) ([472fee1](https://github.com/ayunis-core/ayunis-core/commit/472fee1c7c866cfc52cc0852a43014bbd67c5236))

## [2.40.1](https://github.com/ayunis-core/ayunis-core/compare/v2.40.0...v2.40.1) (2026-09-15)


### Bug Fixes

* **chat:** show the duplicate-name error when creating or editing a skill (AYC-939) ([#1680](https://github.com/ayunis-core/ayunis-core/issues/1680)) ([5eed229](https://github.com/ayunis-core/ayunis-core/commit/5eed229595a5449b7927c53646294af15cc19164))
* **tools:** paginate web and document results (AYC-848) ([#1677](https://github.com/ayunis-core/ayunis-core/issues/1677)) ([d5453cf](https://github.com/ayunis-core/ayunis-core/commit/d5453cfe42567ad983c49d6d88289d05a89a1507))


### Documentation

* **agent:** make implementation delivery autonomous (AYC-000) ([#1681](https://github.com/ayunis-core/ayunis-core/issues/1681)) ([de24437](https://github.com/ayunis-core/ayunis-core/commit/de24437c97fd0d85892159b5d3de3bcbf34a136c))


### Miscellaneous

* **qa:** script the QA teardown and sweep leftovers first (AYC-000) ([#1675](https://github.com/ayunis-core/ayunis-core/issues/1675)) ([7a8e3b8](https://github.com/ayunis-core/ayunis-core/commit/7a8e3b8457fcff44b549433b769266b13a5a149c))

## [2.40.0](https://github.com/ayunis-core/ayunis-core/compare/v2.39.0...v2.40.0) (2026-09-14)


### Features

* **auth:** enforce organization SSO-only sessions (AYC-868) ([#1575](https://github.com/ayunis-core/ayunis-core/issues/1575)) ([c7fcbcb](https://github.com/ayunis-core/ayunis-core/commit/c7fcbcb6533eee78cf752f13c87632932df8f0a0))
* **dev:** add slot management dashboard (AYC-000) ([#1658](https://github.com/ayunis-core/ayunis-core/issues/1658)) ([6dbb8e9](https://github.com/ayunis-core/ayunis-core/commit/6dbb8e94bb0a29693d090d841a213ea391e069dc))
* **sso:** expose SSO-only organization login (AYC-868) ([#1577](https://github.com/ayunis-core/ayunis-core/issues/1577)) ([2989937](https://github.com/ayunis-core/ayunis-core/commit/2989937bcd928de0b86dd600cba7db246b6af821))
* **sso:** manage organization password policy (AYC-868) ([#1576](https://github.com/ayunis-core/ayunis-core/issues/1576)) ([4699cf5](https://github.com/ayunis-core/ayunis-core/commit/4699cf5b61c85076b5544e964497d1539565498f))
* **sso:** persist local password login policy (AYC-868) ([#1574](https://github.com/ayunis-core/ayunis-core/issues/1574)) ([775f442](https://github.com/ayunis-core/ayunis-core/commit/775f442514273d5fd7a671f444af285ed44b9996))


### Bug Fixes

* **i18n:** persist the selected display language (AYC-000) ([#1676](https://github.com/ayunis-core/ayunis-core/issues/1676)) ([cbf2c3f](https://github.com/ayunis-core/ayunis-core/commit/cbf2c3f198d80a9a4be83c7d6f15bc2c321e2e68))
* **integrations:** allow editing connection settings (AYC-942) ([#1664](https://github.com/ayunis-core/ayunis-core/issues/1664)) ([ae2020f](https://github.com/ayunis-core/ayunis-core/commit/ae2020f7988e7cbc4914794ceb26c84104e565a1))
* **integrations:** refetch the list after disabling an integration (AYC-941) ([#1663](https://github.com/ayunis-core/ayunis-core/issues/1663)) ([1944f89](https://github.com/ayunis-core/ayunis-core/commit/1944f8903b6e20b0c6b85b87ac39d909a2dd420f))
* **ui:** close the mobile sidebar on link clicks (AYC-937) ([#1659](https://github.com/ayunis-core/ayunis-core/issues/1659)) ([86998a9](https://github.com/ayunis-core/ayunis-core/commit/86998a978301104de69138158851a4e723e773cb))
* **workspace:** confirm a saved workspace instruction (AYC-954) ([#1662](https://github.com/ayunis-core/ayunis-core/issues/1662)) ([5536dac](https://github.com/ayunis-core/ayunis-core/commit/5536dac82fd671c69f42e8976a0ddaa9ea3aabcc))


### Documentation

* **auth:** document authentication architecture (AYC-000) ([#1601](https://github.com/ayunis-core/ayunis-core/issues/1601)) ([43ef58d](https://github.com/ayunis-core/ayunis-core/commit/43ef58df4267cba3b9f34ea9f037c97cc80c15aa))
* **workflow:** require upfront risk evidence (AYC-942) ([#1674](https://github.com/ayunis-core/ayunis-core/issues/1674)) ([646ca72](https://github.com/ayunis-core/ayunis-core/commit/646ca729775ab443101a9d1bed6fc510043cbc20))


### Miscellaneous

* **deps-sandbox:** bump numpy in /ayunis-core-code-execution/sandbox ([#1665](https://github.com/ayunis-core/ayunis-core/issues/1665)) ([76b88ec](https://github.com/ayunis-core/ayunis-core/commit/76b88ec71ae9bb90e7340336945f5a00425357a8))


### CI/CD

* **deps:** fail the build on a dedupable lockfile (AYC-000) ([#1656](https://github.com/ayunis-core/ayunis-core/issues/1656)) ([ea674b5](https://github.com/ayunis-core/ayunis-core/commit/ea674b511684c233dbf00e40d9f523d5a63ca388))

## [2.39.0](https://github.com/ayunis-core/ayunis-core/compare/v2.38.0...v2.39.0) (2026-09-09)


### Features

* **chat:** show active AI context in sidebar (AYC-677) ([#1636](https://github.com/ayunis-core/ayunis-core/issues/1636)) ([cfcdb91](https://github.com/ayunis-core/ayunis-core/commit/cfcdb91e4338452e2bc3a89657aea268fd38bd9c))
* **chat:** show AI context hint at chat start (AYC-936) ([#1652](https://github.com/ayunis-core/ayunis-core/issues/1652)) ([314101e](https://github.com/ayunis-core/ayunis-core/commit/314101e3c1dfff91f9c8c0836053ee593b47299c))
* **editor:** add justified text alignment (AYC-664) ([#1647](https://github.com/ayunis-core/ayunis-core/issues/1647)) ([ecd2e26](https://github.com/ayunis-core/ayunis-core/commit/ecd2e2631bc666b97aabc7097b58e50eef2a102a))
* **knowledge-bases:** add per-user active state (AYC-821) ([#1569](https://github.com/ayunis-core/ayunis-core/issues/1569)) ([6d8faf7](https://github.com/ayunis-core/ayunis-core/commit/6d8faf7ccc8a0cdfc6439c7e659c79fc448efe4f))
* **knowledge-bases:** unify personal and workspace operations (AYC-935) ([#1644](https://github.com/ayunis-core/ayunis-core/issues/1644)) ([d5059d7](https://github.com/ayunis-core/ayunis-core/commit/d5059d7a20fd22d0811a137dff3c41a28f918dbd))
* **skills:** unify personal and workspace operations (AYC-935) ([#1648](https://github.com/ayunis-core/ayunis-core/issues/1648)) ([87cdc6a](https://github.com/ayunis-core/ayunis-core/commit/87cdc6a9db5b8c2d9f378f904c6895a31c38e776))
* **workspaces:** add workspace resource backend APIs (AYC-871) ([#1618](https://github.com/ayunis-core/ayunis-core/issues/1618)) ([5c39c19](https://github.com/ayunis-core/ayunis-core/commit/5c39c194dc8dc3c31e7e76bc7fe07a79f336e6c7))
* **workspaces:** add workspace resource frontend flows (AYC-871) ([#1619](https://github.com/ayunis-core/ayunis-core/issues/1619)) ([8339fa1](https://github.com/ayunis-core/ayunis-core/commit/8339fa12ba257e30254c8090a36fac3c2c8fdeaf))


### Bug Fixes

* **artifacts:** preserve list item spacing in Word export (AYC-689) ([#1653](https://github.com/ayunis-core/ayunis-core/issues/1653)) ([451f34f](https://github.com/ayunis-core/ayunis-core/commit/451f34f32e18ac1ea1ccebd1d627ef29efd1b8b4))
* **chat:** align long-chat warning with context budget (AYC-922) ([#1635](https://github.com/ayunis-core/ayunis-core/issues/1635)) ([7d70f73](https://github.com/ayunis-core/ayunis-core/commit/7d70f73deaea525e04e6576ba42e460c7ff697fa))
* **i18n:** localize zod's default validation messages (AYC-000) ([#1649](https://github.com/ayunis-core/ayunis-core/issues/1649)) ([7e02b5a](https://github.com/ayunis-core/ayunis-core/commit/7e02b5a66d455f68060e560be4e08e7693a5c128))
* **invites:** make email delivery logs traceable (AYC-918) ([#1639](https://github.com/ayunis-core/ayunis-core/issues/1639)) ([0a647d9](https://github.com/ayunis-core/ayunis-core/commit/0a647d93146660f095899df7ea7b23702a9edc46))
* **sources:** bound source query results (AYC-934) ([#1641](https://github.com/ayunis-core/ayunis-core/issues/1641)) ([e502232](https://github.com/ayunis-core/ayunis-core/commit/e502232d2b1f5cc488f44fb55d6b0d6ce1a598be))
* **ui:** keep primary surfaces usable on mobile (AYC-230) ([#1650](https://github.com/ayunis-core/ayunis-core/issues/1650)) ([294c12e](https://github.com/ayunis-core/ayunis-core/commit/294c12e5e93698386013966b8cd1975ffd8bc680))


### Code Refactoring

* **workspaces:** align project overview UI patterns (AYC-871) ([#1580](https://github.com/ayunis-core/ayunis-core/issues/1580)) ([70dcf45](https://github.com/ayunis-core/ayunis-core/commit/70dcf4582a0eefc7fafaa157595fed8756028bff))
* **workspaces:** establish exclusive resource ownership (AYC-871) ([#1617](https://github.com/ayunis-core/ayunis-core/issues/1617)) ([c8ef1af](https://github.com/ayunis-core/ayunis-core/commit/c8ef1afd02fe0d7e8f9fb4ce8f1948fcd93defb4))


### Miscellaneous

* **deps-frontend:** bump the other group across 1 directory with 28 updates ([#1563](https://github.com/ayunis-core/ayunis-core/issues/1563)) ([7d2bf5c](https://github.com/ayunis-core/ayunis-core/commit/7d2bf5ccec74a7e9a8fbc1a89932459c7cc1d741))
* **deps:** align the Mistral SDK across the workspace (AYC-000) ([#1646](https://github.com/ayunis-core/ayunis-core/issues/1646)) ([658388e](https://github.com/ayunis-core/ayunis-core/commit/658388efef74eb3920dcc9229a89b31a369a66a4))
* **deps:** bump maplibre-gl past the XSS sanitizer advisory (AYC-000) ([#1643](https://github.com/ayunis-core/ayunis-core/issues/1643)) ([5d53c89](https://github.com/ayunis-core/ayunis-core/commit/5d53c8971ca9e6a1e2ed80cab68350e311650199))
* **deps:** bump zod from 3.25.76 to 4.5.4 ([#1609](https://github.com/ayunis-core/ayunis-core/issues/1609)) ([fc39db1](https://github.com/ayunis-core/ayunis-core/commit/fc39db1685e590ac2982c8daf49ee5b9ba6fb65e))
* **deps:** dedupe the workspace lockfile (AYC-000) ([#1655](https://github.com/ayunis-core/ayunis-core/issues/1655)) ([93d8587](https://github.com/ayunis-core/ayunis-core/commit/93d85878563cfd0933d45121752ecba7ff3042ff))
* **deps:** pin shared runtime versions with a pnpm catalog (AYC-000) ([#1654](https://github.com/ayunis-core/ayunis-core/issues/1654)) ([425a75b](https://github.com/ayunis-core/ayunis-core/commit/425a75b03ce69134693aaed091e1479849d9f9e5))
* **deps:** upgrade Orval past critical advisories (AYC-871) ([#1616](https://github.com/ayunis-core/ayunis-core/issues/1616)) ([96d8c3b](https://github.com/ayunis-core/ayunis-core/commit/96d8c3b0904a9106fb01a09a117cf04f26660c2e))
* **deps:** upgrade the OpenAI SDK to v7 (AYC-000) ([#1645](https://github.com/ayunis-core/ayunis-core/issues/1645)) ([7b8d603](https://github.com/ayunis-core/ayunis-core/commit/7b8d603a213ff7674654fb0e3d874ad723c55736))

## [2.38.0](https://github.com/ayunis-core/ayunis-core/compare/v2.37.0...v2.38.0) (2026-09-08)


### Features

* **chat:** add artifact list side panel (AYC-677) ([#1625](https://github.com/ayunis-core/ayunis-core/issues/1625)) ([3565a43](https://github.com/ayunis-core/ayunis-core/commit/3565a43c00912dfbc65e6720455d9821df9c11ef))
* **sources:** accept .odt and .odp uploads (AYC-159) ([#1633](https://github.com/ayunis-core/ayunis-core/issues/1633)) ([366fb8b](https://github.com/ayunis-core/ayunis-core/commit/366fb8b528a5832d2e7ab546f5864ebac0c776d6))


### Bug Fixes

* **letterheads:** position letter content per DIN 5008 (AYC-711) ([#1630](https://github.com/ayunis-core/ayunis-core/issues/1630)) ([ad91de3](https://github.com/ayunis-core/ayunis-core/commit/ad91de371e2dd175de2b5f0399bf50048d8de206))
* **letterheads:** say why a letterhead PDF was rejected (AYC-921) ([#1634](https://github.com/ayunis-core/ayunis-core/issues/1634)) ([0fc1721](https://github.com/ayunis-core/ayunis-core/commit/0fc172149d5605b843b212740e0881595ca06e16))
* **openai-compat:** classify provider input rejections (AYC-901) ([#1632](https://github.com/ayunis-core/ayunis-core/issues/1632)) ([771906d](https://github.com/ayunis-core/ayunis-core/commit/771906d30a245d5a622192b828fbfd3eb488c186))


### Code Refactoring

* **chat:** remove direct CSV source download (AYC-828) ([#1631](https://github.com/ayunis-core/ayunis-core/issues/1631)) ([ad658df](https://github.com/ayunis-core/ayunis-core/commit/ad658df60d673487759a17a0be79b252f86940c4))

## [2.37.0](https://github.com/ayunis-core/ayunis-core/compare/v2.36.0...v2.37.0) (2026-09-07)


### Features

* **chat:** preserve unsent prompts per chat (AYC-912) ([#1623](https://github.com/ayunis-core/ayunis-core/issues/1623)) ([1dfd9b0](https://github.com/ayunis-core/ayunis-core/commit/1dfd9b06b9986f768a9e0037b4d0c8b9395c5b4a))
* **settings:** centralize models and credit limits (AYC-903) ([#1612](https://github.com/ayunis-core/ayunis-core/issues/1612)) ([78b8921](https://github.com/ayunis-core/ayunis-core/commit/78b89215cd1030c0950ce16736043c5dd80ea9ae))


### Bug Fixes

* **anonymization:** translate presidio spans to utf-16 offsets (AYC-905) ([#1620](https://github.com/ayunis-core/ayunis-core/issues/1620)) ([d2245f6](https://github.com/ayunis-core/ayunis-core/commit/d2245f6f2f4214b3b149fd985d3332595cfc13b6))
* **email:** block MJML template injection (AYC-890) ([#1614](https://github.com/ayunis-core/ayunis-core/issues/1614)) ([ceb8724](https://github.com/ayunis-core/ayunis-core/commit/ceb87242a7861d1741106be3570890d7ba06ca29))
* **integrations:** show backend reason in validation toast (AYC-865) ([#1622](https://github.com/ayunis-core/ayunis-core/issues/1622)) ([81deb5a](https://github.com/ayunis-core/ayunis-core/commit/81deb5ac73ee284dec05ebcef7c2f3e9059ea259))
* **messages:** drop lone surrogates before jsonb writes (AYC-902) ([#1613](https://github.com/ayunis-core/ayunis-core/issues/1613)) ([7dfe199](https://github.com/ayunis-core/ayunis-core/commit/7dfe1996fb2e191b085b3756422226cf98dd58a7))
* **models:** preserve the missing-default error page (AYC-881) ([#1626](https://github.com/ayunis-core/ayunis-core/issues/1626)) ([fbcf1f8](https://github.com/ayunis-core/ayunis-core/commit/fbcf1f89f1c6b323f72c293fdb9e8a43856b6452))
* **models:** refresh default model for new chats (AYC-881) ([#1621](https://github.com/ayunis-core/ayunis-core/issues/1621)) ([082865c](https://github.com/ayunis-core/ayunis-core/commit/082865c97b6c9fc9f012c3e89fb685852194ecd0))
* **models:** retry azure rate limits before output (AYC-900) ([#1610](https://github.com/ayunis-core/ayunis-core/issues/1610)) ([d701707](https://github.com/ayunis-core/ayunis-core/commit/d701707cf137293a153b67b96a676e9349e935cb))
* **runs:** report a failed tool-result flush once (AYC-904) ([#1615](https://github.com/ayunis-core/ayunis-core/issues/1615)) ([7ac9946](https://github.com/ayunis-core/ayunis-core/commit/7ac9946ccbe4dee498d6a9db4833b0745829adac))

## [2.36.0](https://github.com/ayunis-core/ayunis-core/compare/v2.35.0...v2.36.0) (2026-09-03)


### Features

* **academy:** replace certificate with teilnahmebestätigung (AYC-000) ([#1600](https://github.com/ayunis-core/ayunis-core/issues/1600)) ([a750b7f](https://github.com/ayunis-core/ayunis-core/commit/a750b7f9d9e79d29101dbdf7a8a5b3e9e5236d1e))
* **chat:** highlight legal references (AYC-863) ([#1566](https://github.com/ayunis-core/ayunis-core/issues/1566)) ([37e16f4](https://github.com/ayunis-core/ayunis-core/commit/37e16f4a801623d3cae21ea94fd9838041b84ccd))


### Bug Fixes

* **auth:** make registration atomic (AYC-627) ([#1587](https://github.com/ayunis-core/ayunis-core/issues/1587)) ([d96cd8c](https://github.com/ayunis-core/ayunis-core/commit/d96cd8c249c70fb0b830ddb96a846be95c1d368e))
* **invites:** require tenant admin for invitations (AYC-889) ([#1597](https://github.com/ayunis-core/ayunis-core/issues/1597)) ([b1327e6](https://github.com/ayunis-core/ayunis-core/commit/b1327e67cec4d166affc7d5573fc52e583be62eb))
* **models:** classify provider rate limits (AYC-893) ([#1599](https://github.com/ayunis-core/ayunis-core/issues/1599)) ([a679df0](https://github.com/ayunis-core/ayunis-core/commit/a679df001bcf9238abfd5b33e6e6183e02c172d2))
* **tooling:** make bundle-frontend.sh work in the pnpm workspace (AYC-000) ([#1592](https://github.com/ayunis-core/ayunis-core/issues/1592)) ([8659890](https://github.com/ayunis-core/ayunis-core/commit/8659890928d1f778aeae8aa915797f1e1a5f9780))


### Code Refactoring

* **logging:** decouple application logging from Pino (AYC-817) ([#1591](https://github.com/ayunis-core/ayunis-core/issues/1591)) ([b53b4f5](https://github.com/ayunis-core/ayunis-core/commit/b53b4f529dc519dd0caa1397da859f4dfcf6a139))


### Documentation

* **tooling:** replace stale npm commands with pnpm (AYC-000) ([#1593](https://github.com/ayunis-core/ayunis-core/issues/1593)) ([be2b752](https://github.com/ayunis-core/ayunis-core/commit/be2b7522967a86377d0f3313deb0094fc9de82a6))
* **tooling:** require feature flag on and off contracts (AYC-000) ([#1520](https://github.com/ayunis-core/ayunis-core/issues/1520)) ([8737b4b](https://github.com/ayunis-core/ayunis-core/commit/8737b4b7d614f72417716ea6fc4d53e2b4f5bb76))


### Miscellaneous

* **deps-backend:** bump the other group across 1 directory with 21 updates ([#1562](https://github.com/ayunis-core/ayunis-core/issues/1562)) ([cb362fc](https://github.com/ayunis-core/ayunis-core/commit/cb362fcfe2692f58f01d1067ee285d4ab4ae6fdd))
* **tooling:** ignore local .pnpm-store directory (AYC-000) ([#1596](https://github.com/ayunis-core/ayunis-core/issues/1596)) ([688e981](https://github.com/ayunis-core/ayunis-core/commit/688e981adb0be6042d38092e07127e3e60aa9959))


### CI/CD

* **deps:** move dependabot npm updates to the workspace root (AYC-000) ([#1590](https://github.com/ayunis-core/ayunis-core/issues/1590)) ([76e4dca](https://github.com/ayunis-core/ayunis-core/commit/76e4dca8ae2c07cce7198e24c7324966536126eb))

## [2.35.0](https://github.com/ayunis-core/ayunis-core/compare/v2.34.1...v2.35.0) (2026-09-02)


### Features

* **extensions:** add runtime skills extensions (AYC-694) ([#1439](https://github.com/ayunis-core/ayunis-core/issues/1439)) ([c0a555f](https://github.com/ayunis-core/ayunis-core/commit/c0a555f16ae94b8a4b5c606de31754cb028cc870))
* **orgs:** let super admins rename an organisation (AYC-887) ([#1588](https://github.com/ayunis-core/ayunis-core/issues/1588)) ([9066430](https://github.com/ayunis-core/ayunis-core/commit/90664303666dc47a36fba52b2c63c2cfbbd8b61b))


### Bug Fixes

* **academy:** rename KI-Führerschein for AI Act compliance (AYC-833) ([#1528](https://github.com/ayunis-core/ayunis-core/issues/1528)) ([aecb5d3](https://github.com/ayunis-core/ayunis-core/commit/aecb5d32245f7b32ec22ab65624b1f448d64babb))
* **dev:** terminate the full process tree on ./dev down (AYC-877) ([#1586](https://github.com/ayunis-core/ayunis-core/issues/1586)) ([c6c9717](https://github.com/ayunis-core/ayunis-core/commit/c6c9717a1879dd51284f4d3afc6f42bb8dd727a8))


### Documentation

* **workflow:** add proportional validation paths (AYC-000) ([#1567](https://github.com/ayunis-core/ayunis-core/issues/1567)) ([99dd760](https://github.com/ayunis-core/ayunis-core/commit/99dd760b5f8e243a8a6c1430ffd5aa9c37901aa4))

## [2.34.1](https://github.com/ayunis-core/ayunis-core/compare/v2.34.0...v2.34.1) (2026-09-01)


### Bug Fixes

* **auth:** stop the login rate limit from masking the account lockout error (AYC-377) ([#1573](https://github.com/ayunis-core/ayunis-core/issues/1573)) ([2c05c8d](https://github.com/ayunis-core/ayunis-core/commit/2c05c8d08ff61a982da1ed27115119dcd7f2ff8f))
* **chat:** temporarily disable map runtime tool (AYC-827) ([#1584](https://github.com/ayunis-core/ayunis-core/issues/1584)) ([9a8054a](https://github.com/ayunis-core/ayunis-core/commit/9a8054a084bd4e79de38c4fd6ab2fa5924a1f142))
* **super-admin:** guard every super admin route at the layout (AYC-000) ([#1583](https://github.com/ayunis-core/ayunis-core/issues/1583)) ([1b3338b](https://github.com/ayunis-core/ayunis-core/commit/1b3338b3e0f4e09193f5299ebc34f5a2ef5ecde2))


### Code Refactoring

* **runs:** remove legacy agent orchestration path (AYC-769) ([#1565](https://github.com/ayunis-core/ayunis-core/issues/1565)) ([1bd9740](https://github.com/ayunis-core/ayunis-core/commit/1bd9740d7e3561ceb68aecd82fc30187e449b489))


### Documentation

* **workflow:** place backend responsibilities before coding (AYC-000) ([#1579](https://github.com/ayunis-core/ayunis-core/issues/1579)) ([44fbfd9](https://github.com/ayunis-core/ayunis-core/commit/44fbfd945c6320af889d314c246fe7f0bd69ecd0))

## [2.34.0](https://github.com/ayunis-core/ayunis-core/compare/v2.33.0...v2.34.0) (2026-08-31)


### Features

* **auth:** add account lockout management UI (AYC-377) ([#1512](https://github.com/ayunis-core/ayunis-core/issues/1512)) ([1ce7a1c](https://github.com/ayunis-core/ayunis-core/commit/1ce7a1cccdf5da8feb3aa1c39fe825dc703157ee))
* **auth:** enforce configurable account lockout and recovery (AYC-377) ([#1511](https://github.com/ayunis-core/ayunis-core/issues/1511)) ([0ca0786](https://github.com/ayunis-core/ayunis-core/commit/0ca0786cf5726b6aaa984e5547c61c608fedfca8))
* **auth:** inform users when their account is locked (AYC-377) ([#1525](https://github.com/ayunis-core/ayunis-core/issues/1525)) ([ac187e1](https://github.com/ayunis-core/ayunis-core/commit/ac187e15fb7388df9d691af4978897438d070298))
* **auth:** make SSO login generally available (AYC-367) ([#1534](https://github.com/ayunis-core/ayunis-core/issues/1534)) ([341ebad](https://github.com/ayunis-core/ayunis-core/commit/341ebad52fa6f287f764db652668cc62989895e6))
* **auth:** persist account lockout state (AYC-377) ([#1510](https://github.com/ayunis-core/ayunis-core/issues/1510)) ([d2be72e](https://github.com/ayunis-core/ayunis-core/commit/d2be72efe07b9d7b80eb38246c8b3aac30e1c153))
* **chat:** allow manual unmasking of pii terms within a chat (AYC-807) ([#1466](https://github.com/ayunis-core/ayunis-core/issues/1466)) ([5abf5bb](https://github.com/ayunis-core/ayunis-core/commit/5abf5bb0e80d9834d7b62f3b4626f68b60c381b6))
* **credit-limits:** add monthly API key credit limits (AYC-867) ([#1571](https://github.com/ayunis-core/ayunis-core/issues/1571)) ([6566d99](https://github.com/ayunis-core/ayunis-core/commit/6566d99950adbd2ebd9920d18cc969c2c1454c92))
* **models:** extend team model overrides (AYC-870) ([#1572](https://github.com/ayunis-core/ayunis-core/issues/1572)) ([12dd343](https://github.com/ayunis-core/ayunis-core/commit/12dd343d3694a8182e8bef8dc02173a9fdd9308d))


### Bug Fixes

* **retrievers:** extract text from embedded PDF screenshots (AYC-815) ([#1553](https://github.com/ayunis-core/ayunis-core/issues/1553)) ([5c2768c](https://github.com/ayunis-core/ayunis-core/commit/5c2768c5ac052437b47c759034ce2e5348d60356))
* **sso:** hide local auth settings for SSO users (AYC-861) ([#1568](https://github.com/ayunis-core/ayunis-core/issues/1568)) ([2b6c794](https://github.com/ayunis-core/ayunis-core/commit/2b6c794ad1d1dd6855727dc3d1a04850550a3e04))


### Tests

* **e2e:** cover screenshot PDF extraction (AYC-815) ([#1554](https://github.com/ayunis-core/ayunis-core/issues/1554)) ([3edbdda](https://github.com/ayunis-core/ayunis-core/commit/3edbdda7777a42c9479741d8e7b882583b26b378))

## [2.33.0](https://github.com/ayunis-core/ayunis-core/compare/v2.32.0...v2.33.0) (2026-08-28)


### Features

* **auth:** show returning SSO sign-in (AYC-856) ([#1561](https://github.com/ayunis-core/ayunis-core/issues/1561)) ([210ca27](https://github.com/ayunis-core/ayunis-core/commit/210ca27ba8d24e8a5ffac0bae313c2ca4ee25de1))
* **sso:** remember successful SSO organization (AYC-856) ([#1560](https://github.com/ayunis-core/ayunis-core/issues/1560)) ([6cefdbe](https://github.com/ayunis-core/ayunis-core/commit/6cefdbeea2baf36350e8678901886d7a740e6ec2))


### Bug Fixes

* **anonymization:** retry transient provider timeouts (AYC-852) ([#1551](https://github.com/ayunis-core/ayunis-core/issues/1551)) ([91b25ec](https://github.com/ayunis-core/ayunis-core/commit/91b25ec0677da79f1a84111a9d54d82affdd37f5))
* **runs:** bound exhausted provider server retries (AYC-849) ([#1549](https://github.com/ayunis-core/ayunis-core/issues/1549)) ([0311823](https://github.com/ayunis-core/ayunis-core/commit/031182367a06c7e1d600eb479b093e433cbf237a))
* **runs:** fall back after malformed tool retries (AYC-851) ([#1552](https://github.com/ayunis-core/ayunis-core/issues/1552)) ([10f3d71](https://github.com/ayunis-core/ayunis-core/commit/10f3d71a072211d729574e0f473d7db2617865a8))
* **runs:** retry bounded provider timeouts (AYC-850) ([#1550](https://github.com/ayunis-core/ayunis-core/issues/1550)) ([61df6d9](https://github.com/ayunis-core/ayunis-core/commit/61df6d9336964aad5b3c71ac907b4bd766bf607a))
* **sso:** skip broker logout screen (AYC-854) ([#1559](https://github.com/ayunis-core/ayunis-core/issues/1559)) ([cf8bd02](https://github.com/ayunis-core/ayunis-core/commit/cf8bd02fa73307cd3c6034b58ca44f4ba58a5d04))


### CI/CD

* **deploy:** retire legacy internal deployment (AYC-591) ([#1557](https://github.com/ayunis-core/ayunis-core/issues/1557)) ([a0911b5](https://github.com/ayunis-core/ayunis-core/commit/a0911b5b88cddba8b9e91af5272a5e4860948363))

## [2.32.0](https://github.com/ayunis-core/ayunis-core/compare/v2.31.0...v2.32.0) (2026-08-28)


### Features

* **sso:** allow multiple verified domains (AYC-841) ([#1546](https://github.com/ayunis-core/ayunis-core/issues/1546)) ([b39cf12](https://github.com/ayunis-core/ayunis-core/commit/b39cf12e5d2abd1ebf8c629dce0a94a5ee25e728))
* **sso:** redirect directly to the org IdP (AYC-842) ([#1543](https://github.com/ayunis-core/ayunis-core/issues/1543)) ([854c355](https://github.com/ayunis-core/ayunis-core/commit/854c35501f025fb7d43e288947418fb569be3d48))


### Bug Fixes

* **sso:** remove organization linking widget (AYC-844) ([#1548](https://github.com/ayunis-core/ayunis-core/issues/1548)) ([506046b](https://github.com/ayunis-core/ayunis-core/commit/506046b4af7e8558fa20ca18ad712b8d296f2067))

## [2.31.0](https://github.com/ayunis-core/ayunis-core/compare/v2.30.3...v2.31.0) (2026-08-27)


### Features

* **models:** warn users about provider faults (AYC-000) ([#1529](https://github.com/ayunis-core/ayunis-core/issues/1529)) ([6b9cf5d](https://github.com/ayunis-core/ayunis-core/commit/6b9cf5d98dd459e31697ff74e8618c1b2fc016a4))
* **openai-compat:** support inline documents (AYC-835) ([#1530](https://github.com/ayunis-core/ayunis-core/issues/1530)) ([4d45446](https://github.com/ayunis-core/ayunis-core/commit/4d454468e95b7e60d8fda0f7506257c3bb430384))


### Bug Fixes

* **invites:** prevent global bulk invite conflicts (AYC-735) ([0812b16](https://github.com/ayunis-core/ayunis-core/commit/0812b16eff22f6b846c6b8b0ceb7fa6353788995))
* **retrievers:** classify malformed pdf parse failures (AYC-810) ([#1537](https://github.com/ayunis-core/ayunis-core/issues/1537)) ([7408883](https://github.com/ayunis-core/ayunis-core/commit/74088833f23220c5d584d60cf11f1773f087ac65))
* **runs:** abort deleted-thread tool persistence (AYC-738) ([#1539](https://github.com/ayunis-core/ayunis-core/issues/1539)) ([2befd9f](https://github.com/ayunis-core/ayunis-core/commit/2befd9f323ed0a9116adb0dba2f32407682205f3))
* **runs:** preserve anonymization outage classes (AYC-739) ([#1540](https://github.com/ayunis-core/ayunis-core/issues/1540)) ([15e82cf](https://github.com/ayunis-core/ayunis-core/commit/15e82cfda730e442efb4056dd1bc52e46b4017d7))
* **runs:** preserve large tool results (AYC-000) ([#1533](https://github.com/ayunis-core/ayunis-core/issues/1533)) ([9554199](https://github.com/ayunis-core/ayunis-core/commit/9554199ef044447e90d2ae36fcc1406cd2b8276a))
* **runs:** recover malformed tool-only turns (AYC-811) ([#1541](https://github.com/ayunis-core/ayunis-core/issues/1541)) ([da3f595](https://github.com/ayunis-core/ayunis-core/commit/da3f5957d973f76ca27e850937f88131250cecc4))
* **runs:** retry transient provider server failures (AYC-812) ([#1536](https://github.com/ayunis-core/ayunis-core/issues/1536)) ([e191f6f](https://github.com/ayunis-core/ayunis-core/commit/e191f6fb7b62df4bee2bcac152c30f93b59e5866))
* **sources:** join ambient transactions for skill attachments (AYC-632) ([#1531](https://github.com/ayunis-core/ayunis-core/issues/1531)) ([dfe55bd](https://github.com/ayunis-core/ayunis-core/commit/dfe55bda76a7c5c66334693bea706c90af0b79da))
* **sources:** reject malformed spreadsheet uploads (AYC-809) ([#1538](https://github.com/ayunis-core/ayunis-core/issues/1538)) ([7720f1c](https://github.com/ayunis-core/ayunis-core/commit/7720f1c8ac3028cd302db3d6447bd6532bd3c6e0))
* **ui:** stop persisting sidebar cookie (AYC-000) ([#1535](https://github.com/ayunis-core/ayunis-core/issues/1535)) ([d4d13c8](https://github.com/ayunis-core/ayunis-core/commit/d4d13c8938fdc01d5be49c1cd13572a79f7412f2))

## [2.30.3](https://github.com/ayunis-core/ayunis-core/compare/v2.30.2...v2.30.3) (2026-08-26)


### Bug Fixes

* **auth:** keep logout lifecycle available with SSO disabled (AYC-367) ([#1519](https://github.com/ayunis-core/ayunis-core/issues/1519)) ([688f67e](https://github.com/ayunis-core/ayunis-core/commit/688f67e9d204dad8ba675edfaffcb1c5cdb3781c))
* **knowledge-bases:** open collections shared through skills (AYC-13) ([#1527](https://github.com/ayunis-core/ayunis-core/issues/1527)) ([7610a89](https://github.com/ayunis-core/ayunis-core/commit/7610a8932dc9d3c378975d14aaefe4fa91234a82))
* **mcp:** bound capability discovery latency (AYC-825) ([#1503](https://github.com/ayunis-core/ayunis-core/issues/1503)) ([d6abbfb](https://github.com/ayunis-core/ayunis-core/commit/d6abbfb11ba56b58f90af0661f8e7db477072adb))
* **observability:** log tool fingerprints on provider failures (AYC-827) ([#1523](https://github.com/ayunis-core/ayunis-core/issues/1523)) ([5a5ae01](https://github.com/ayunis-core/ayunis-core/commit/5a5ae01c8d56d937eb1f6be7673700b78af471e8))
* **retrievers:** classify Mistral OCR 422 responses (AYC-813) ([#1505](https://github.com/ayunis-core/ayunis-core/issues/1505)) ([4b47a5d](https://github.com/ayunis-core/ayunis-core/commit/4b47a5dd66c639270c458484f251b0821ebd46fc))
* **runs:** recover residual malformed tool calls (AYC-824) ([#1504](https://github.com/ayunis-core/ayunis-core/issues/1504)) ([c56aadc](https://github.com/ayunis-core/ayunis-core/commit/c56aadcbd869ce887d632f960ea290cdd2eae6fc))


### Documentation

* **agent:** require cross-user access testing (AYC-13) ([#1508](https://github.com/ayunis-core/ayunis-core/issues/1508)) ([1dcf35d](https://github.com/ayunis-core/ayunis-core/commit/1dcf35d7c855fdcdfea7775355e76533ecb2909f))


### Tests

* **e2e:** cover shared skill knowledge base access (AYC-13) ([#1502](https://github.com/ayunis-core/ayunis-core/issues/1502)) ([9d94b8b](https://github.com/ayunis-core/ayunis-core/commit/9d94b8b74bb78d82053f5950d172382037155c84))


### Miscellaneous

* **ai:** add persistence query review skill (AYC-377) ([#1522](https://github.com/ayunis-core/ayunis-core/issues/1522)) ([bf8a0f4](https://github.com/ayunis-core/ayunis-core/commit/bf8a0f483225e94bfb1e69a86e54246c8ee7e661))
* **seed:** add shared skill knowledge base manual fixture (AYC-13) ([#1501](https://github.com/ayunis-core/ayunis-core/issues/1501)) ([24f711b](https://github.com/ayunis-core/ayunis-core/commit/24f711b97759d481c5a60faec694c9f73b33a556))
* **ui:** add Storybook component catalog (AYC-000) ([#1353](https://github.com/ayunis-core/ayunis-core/issues/1353)) ([e5ecd39](https://github.com/ayunis-core/ayunis-core/commit/e5ecd397d22bf1cb9ffaad93d399a4151fd81fe1))

## [2.30.2](https://github.com/ayunis-core/ayunis-core/compare/v2.30.1...v2.30.2) (2026-08-25)


### Bug Fixes

* **models:** log Azure server diagnostics (AYC-827) ([#1517](https://github.com/ayunis-core/ayunis-core/issues/1517)) ([6c68ebf](https://github.com/ayunis-core/ayunis-core/commit/6c68ebff249e2bfc7978d348d32a788bd92fcb10))
* **runtime:** retry empty provider responses (AYC-806) ([#1516](https://github.com/ayunis-core/ayunis-core/issues/1516)) ([cfe151b](https://github.com/ayunis-core/ayunis-core/commit/cfe151ba5bbc9d45b75f71e3e78503328e4cb9e5))

## [2.30.1](https://github.com/ayunis-core/ayunis-core/compare/v2.30.0...v2.30.1) (2026-08-24)


### Bug Fixes

* **auth:** unify logout under authentication route (AYC-000) ([#1514](https://github.com/ayunis-core/ayunis-core/issues/1514)) ([e06b664](https://github.com/ayunis-core/ayunis-core/commit/e06b66466a10fb584c024477f801e64c0828744c))
* **inference:** normalize unsupported strict tool schemas (AYC-000) ([#1513](https://github.com/ayunis-core/ayunis-core/issues/1513)) ([7998de6](https://github.com/ayunis-core/ayunis-core/commit/7998de6f967ef6efc5c23031b02ee7bd7c8f8878))

## [2.30.0](https://github.com/ayunis-core/ayunis-core/compare/v2.29.1...v2.30.0) (2026-08-24)


### Features

* **auth:** add email-first SSO discovery (AYC-643) ([#1417](https://github.com/ayunis-core/ayunis-core/issues/1417)) ([50d7fc9](https://github.com/ayunis-core/ayunis-core/commit/50d7fc9b7dfb22a9fa8cc6fd6c60cbc25674519b))
* **auth:** add explicit SSO account linking (AYC-642) ([#1410](https://github.com/ayunis-core/ayunis-core/issues/1410)) ([ce358a5](https://github.com/ayunis-core/ayunis-core/commit/ce358a562f82af9cda5b6465f70b781c01f34a37))
* **auth:** add fixed SSO completion routes (AYC-643) ([#1416](https://github.com/ayunis-core/ayunis-core/issues/1416)) ([dc0e5ba](https://github.com/ayunis-core/ayunis-core/commit/dc0e5ba4c924018dd9831cd0b9e4b051c263a6d7))
* **auth:** add SSO account linking and logout UX (AYC-643) ([#1418](https://github.com/ayunis-core/ayunis-core/issues/1418)) ([301a839](https://github.com/ayunis-core/ayunis-core/commit/301a839997f6f3c5585aa868986beb720d2b2f58))
* **auth:** bound SSO reauthentication lifetime (AYC-642) ([#1412](https://github.com/ayunis-core/ayunis-core/issues/1412)) ([29818a9](https://github.com/ayunis-core/ayunis-core/commit/29818a9bc8bd231736ad0764703b12c1a8d9cb7c))
* **auth:** revoke broker-backed SSO sessions (AYC-642) ([#1411](https://github.com/ayunis-core/ayunis-core/issues/1411)) ([c2b5cda](https://github.com/ayunis-core/ayunis-core/commit/c2b5cda21a67446cf39b2e31129a94f0f734585f))
* **auth:** share MFA-aware session completion (AYC-642) ([#1408](https://github.com/ayunis-core/ayunis-core/issues/1408)) ([2c15bb0](https://github.com/ayunis-core/ayunis-core/commit/2c15bb081aa9df46c90fde0104f6c3e2a8f3b041))
* **chat:** add GeoJSON map displayable widget (AYC-729) ([#1379](https://github.com/ayunis-core/ayunis-core/issues/1379)) ([6c9d7d7](https://github.com/ayunis-core/ayunis-core/commit/6c9d7d76c5bf9395945963288afbe84016b70031))
* **sso:** issue Core sessions from broker callback (AYC-642) ([#1409](https://github.com/ayunis-core/ayunis-core/issues/1409)) ([db12542](https://github.com/ayunis-core/ayunis-core/commit/db125426ce3d1c0f393e005c8d07b9702bbb12d1))


### Bug Fixes

* **observability:** suppress raw ERR_SOCKET_TIMEOUT duplicates (AYC-767) ([#1506](https://github.com/ayunis-core/ayunis-core/issues/1506)) ([cf9a835](https://github.com/ayunis-core/ayunis-core/commit/cf9a8354d060b2ac2c7b1dc2f75298849bd834a7))
* **rag:** enforce PDF page cap on web-fetched and crawled PDFs (AYC-332) ([#1478](https://github.com/ayunis-core/ayunis-core/issues/1478)) ([8f2f4c8](https://github.com/ayunis-core/ayunis-core/commit/8f2f4c8bb54fb2bb2640df7a5096c5b106ba25ba))


### Documentation

* **auth:** add municipal SSO rollout runbook (AYC-643) ([#1420](https://github.com/ayunis-core/ayunis-core/issues/1420)) ([292775a](https://github.com/ayunis-core/ayunis-core/commit/292775abd74c9506c3118db59a7a61e9e4b0a6b7))

## [2.29.1](https://github.com/ayunis-core/ayunis-core/compare/v2.29.0...v2.29.1) (2026-08-20)


### Bug Fixes

* **workspaces:** repair project listing queries (AYC-000) ([#1491](https://github.com/ayunis-core/ayunis-core/issues/1491)) ([91f71ea](https://github.com/ayunis-core/ayunis-core/commit/91f71eaeb02cb98e0c4c5b7400d21745b3883ead))

## [2.29.0](https://github.com/ayunis-core/ayunis-core/compare/v2.28.0...v2.29.0) (2026-08-20)


### Features

* **artifacts:** list artifacts by project (AYC-702) ([#1458](https://github.com/ayunis-core/ayunis-core/issues/1458)) ([bebfeec](https://github.com/ayunis-core/ayunis-core/commit/bebfeecc647f7aafab75f02ad9a1b5573bab9e43))
* **workspaces:** add project context frontend ui (AYC-701) ([#1402](https://github.com/ayunis-core/ayunis-core/issues/1402)) ([39835ac](https://github.com/ayunis-core/ayunis-core/commit/39835ac5e1a57408423e5d141f73eb1e7006b10b))
* **workspaces:** show project artifacts (AYC-702) ([#1459](https://github.com/ayunis-core/ayunis-core/issues/1459)) ([dd8985d](https://github.com/ayunis-core/ayunis-core/commit/dd8985d4d0e471ca8a005535a107e638439bd212))


### Bug Fixes

* **workspaces:** quote knowledge base assignment alias (AYC-701) ([#1476](https://github.com/ayunis-core/ayunis-core/issues/1476)) ([272a07e](https://github.com/ayunis-core/ayunis-core/commit/272a07e86834b7d3a776cb7b624bb07afff05794))


### Documentation

* **workspaces:** document project context changes (AYC-701) ([#1404](https://github.com/ayunis-core/ayunis-core/issues/1404)) ([04e3afc](https://github.com/ayunis-core/ayunis-core/commit/04e3afc08652e35f37e2b1736e59154a7e84f92c))

## [2.28.0](https://github.com/ayunis-core/ayunis-core/compare/v2.27.0...v2.28.0) (2026-08-19)


### Features

* **admin-settings:** explain permissions and roles with tooltips (AYC-763) ([#1462](https://github.com/ayunis-core/ayunis-core/issues/1462)) ([e1d9751](https://github.com/ayunis-core/ayunis-core/commit/e1d9751507c7960785003029a6f338ba949dc14e))
* **admin:** add searchable super-admin user list (AYC-766) ([#1472](https://github.com/ayunis-core/ayunis-core/issues/1472)) ([a0b2248](https://github.com/ayunis-core/ayunis-core/commit/a0b2248ab7de355997d767c941cb70f5574f25b4))
* **chat:** increase context budget to 200k tokens (AYC-000) ([#1456](https://github.com/ayunis-core/ayunis-core/issues/1456)) ([8373e94](https://github.com/ayunis-core/ayunis-core/commit/8373e94a06913b6b000ee6d0246bcd848f328a25))
* **e2e:** add deterministic playwright test suite (AYC-0000) ([#1388](https://github.com/ayunis-core/ayunis-core/issues/1388)) ([59200cf](https://github.com/ayunis-core/ayunis-core/commit/59200cf15b104cb4b5674d8ccf64205fe462eb33))
* **e2e:** add temporary PR media scenes (AYC-0000) ([#1463](https://github.com/ayunis-core/ayunis-core/issues/1463)) ([24a6b59](https://github.com/ayunis-core/ayunis-core/commit/24a6b5934cf42e9fc7227bc24af53c76dff2d63a))


### Bug Fixes

* **auth:** redirect signed-in users away from the login page (AYC-659) ([#1453](https://github.com/ayunis-core/ayunis-core/issues/1453)) ([bc3ac3d](https://github.com/ayunis-core/ayunis-core/commit/bc3ac3de977a53bb828f4e9c924c6c6ed2c685db))
* **runs:** log runtime provider rejection diagnostics (AYC-000) ([#1442](https://github.com/ayunis-core/ayunis-core/issues/1442)) ([a004102](https://github.com/ayunis-core/ayunis-core/commit/a004102b60c390702191417534935f061d4d5bcd))
* **runs:** retry malformed completed tool calls (AYC-741) ([#1465](https://github.com/ayunis-core/ayunis-core/issues/1465)) ([d18ca89](https://github.com/ayunis-core/ayunis-core/commit/d18ca895f40bb9871878b5965899d274662cce0c))


### Documentation

* **skills:** split git-workflow into hot path and on-demand references (AYC-000) ([#1473](https://github.com/ayunis-core/ayunis-core/issues/1473)) ([cde8a24](https://github.com/ayunis-core/ayunis-core/commit/cde8a2485f537536f6c63bc43940dbab0a2a8cd1))


### Tests

* **e2e:** add screenshot demo scene registry (AYC-0000) ([#1396](https://github.com/ayunis-core/ayunis-core/issues/1396)) ([cbb134d](https://github.com/ayunis-core/ayunis-core/commit/cbb134df86e92eb4b5580f8a7ded055ecde6a8e0))
* **e2e:** extract screenshot media helpers (AYC-0000) ([#1395](https://github.com/ayunis-core/ayunis-core/issues/1395)) ([1dfed3b](https://github.com/ayunis-core/ayunis-core/commit/1dfed3b030953500737a66db654f7ad4b4f416ea))
* **frontend:** add e2e test ids (AYC-0000) ([#1397](https://github.com/ayunis-core/ayunis-core/issues/1397)) ([303b147](https://github.com/ayunis-core/ayunis-core/commit/303b1476ed66adf8011b6a730825f22f0bcd4a30))


### Miscellaneous

* **packages:** align agent-runtime, inference and provider engines to node 24 (AYC-000) ([#1455](https://github.com/ayunis-core/ayunis-core/issues/1455)) ([921bbde](https://github.com/ayunis-core/ayunis-core/commit/921bbdef9a277176e3f21676e8f06aaf89a35d7d))
* **tooling:** enforce absolute imports via eslint (AYC-000) ([#1457](https://github.com/ayunis-core/ayunis-core/issues/1457)) ([fa761f0](https://github.com/ayunis-core/ayunis-core/commit/fa761f0d04ce48e63352c43f083f1ca0630eea3f))


### CI/CD

* **e2e:** reuse build artifacts for browser tests (AYC-0000) ([#1468](https://github.com/ayunis-core/ayunis-core/issues/1468)) ([70f99ce](https://github.com/ayunis-core/ayunis-core/commit/70f99ce8cefb5f87f7340279448775eca52bab2d))
* reduce duplicated workflow setup (AYC-0000) ([#1470](https://github.com/ayunis-core/ayunis-core/issues/1470)) ([c140b1d](https://github.com/ayunis-core/ayunis-core/commit/c140b1de083d12373948b005ccfe64ab9dbd41bd))

## [2.27.0](https://github.com/ayunis-core/ayunis-core/compare/v2.26.0...v2.27.0) (2026-08-15)


### Features

* **observability:** add agent runtime rollout telemetry (AYC-770) ([#1436](https://github.com/ayunis-core/ayunis-core/issues/1436)) ([a410088](https://github.com/ayunis-core/ayunis-core/commit/a4100882e55cf520e6031a178c79ceb03c0a1d2d))
* **observability:** add appsignal process monitors (AYC-000) ([#1441](https://github.com/ayunis-core/ayunis-core/issues/1441)) ([2ce40b3](https://github.com/ayunis-core/ayunis-core/commit/2ce40b3a95b13a93eb2888a5c155bdbc8f588303))
* **tools:** unify runtime tool execution callbacks (AYC-704) ([#1433](https://github.com/ayunis-core/ayunis-core/issues/1433)) ([27d64e4](https://github.com/ayunis-core/ayunis-core/commit/27d64e44108487c8e55b4d8359f5a96af875f7dc))


### Bug Fixes

* **models:** add safe provider rejection telemetry (AYC-000) ([#1434](https://github.com/ayunis-core/ayunis-core/issues/1434)) ([b30dfef](https://github.com/ayunis-core/ayunis-core/commit/b30dfefa16a5d2ee287ff687a09089ef5a1b4ee6))
* **observability:** allow frontend appsignal telemetry (AYC-000) ([#1440](https://github.com/ayunis-core/ayunis-core/issues/1440)) ([99aac0d](https://github.com/ayunis-core/ayunis-core/commit/99aac0d3b223c9b7a903cc6ff27b644fc15acc78))

## [2.26.0](https://github.com/ayunis-core/ayunis-core/compare/v2.25.0...v2.26.0) (2026-08-15)


### Features

* **auth:** manage SSO connections in Superadmin (AYC-640) ([#1378](https://github.com/ayunis-core/ayunis-core/issues/1378)) ([f3018aa](https://github.com/ayunis-core/ayunis-core/commit/f3018aa3b55f7850f8030b3d75c19ad5d89b338e))
* **logging:** enforce pino-only backend (AYC-760) ([#1431](https://github.com/ayunis-core/ayunis-core/issues/1431)) ([b61cd3f](https://github.com/ayunis-core/ayunis-core/commit/b61cd3f907b07274e7bfe36cb3090951a100e3f3))
* **observability:** count provider outage failures (AYC-740) ([#1398](https://github.com/ayunis-core/ayunis-core/issues/1398)) ([3c5b3ec](https://github.com/ayunis-core/ayunis-core/commit/3c5b3ec75bfdf4542716677738d7bdc12d062f61))
* **workspaces:** group chats into projects with sidebar, pinning and pickers (AYC-700) ([#1389](https://github.com/ayunis-core/ayunis-core/issues/1389)) ([e9121b7](https://github.com/ayunis-core/ayunis-core/commit/e9121b7b6f9a86c770d910bec9ef2c6ea1603e70))


### Bug Fixes

* **chat:** show full tool source text without clipped rounded container (AYC-731) ([#1381](https://github.com/ayunis-core/ayunis-core/issues/1381)) ([50bb851](https://github.com/ayunis-core/ayunis-core/commit/50bb851635678875fac6ed74834b7a59cb6aa64a))
* **invites:** reject globally-existing email invites to prevent 500 (AYC-734) ([#1383](https://github.com/ayunis-core/ayunis-core/issues/1383)) ([184ce4c](https://github.com/ayunis-core/ayunis-core/commit/184ce4c309dba17d93780063892e3d8f1b18d62f))
* **sources:** support .eml email file uploads (AYC-725) ([#1380](https://github.com/ayunis-core/ayunis-core/issues/1380)) ([f059f63](https://github.com/ayunis-core/ayunis-core/commit/f059f634dd5b3a1ef175673871f9d6cbcab1b635))


### Code Refactoring

* **iam:** join the ambient transaction in provisioning repositories (AYC-627) ([#1382](https://github.com/ayunis-core/ayunis-core/issues/1382)) ([2429e88](https://github.com/ayunis-core/ayunis-core/commit/2429e8886d33031ce857a5b21e0aee3cffad1594))


### Miscellaneous

* **seed:** seed demo workspaces for local development (AYC-700) ([#1347](https://github.com/ayunis-core/ayunis-core/issues/1347)) ([bd68bbc](https://github.com/ayunis-core/ayunis-core/commit/bd68bbc6b8fd4f655a2549569b4627380047d2b7))

## [2.25.0](https://github.com/ayunis-core/ayunis-core/compare/v2.24.0...v2.25.0) (2026-08-12)


### Features

* **academy:** show certificate status to members and admins (AYC-598) ([#1322](https://github.com/ayunis-core/ayunis-core/issues/1322)) ([e81dca6](https://github.com/ayunis-core/ayunis-core/commit/e81dca6fa82710543b076c9b7191f8d4e708ab2c))
* **academy:** warn members before their certificate expires (AYC-599) ([#1323](https://github.com/ayunis-core/ayunis-core/issues/1323)) ([fdf6d9b](https://github.com/ayunis-core/ayunis-core/commit/fdf6d9bd59e03d4ff52b6f86a891c4439330d817))
* **observability:** frontend appsignal sourcemaps, ignore rules and context tags (AYC-539) ([#1251](https://github.com/ayunis-core/ayunis-core/issues/1251)) ([2e57bf6](https://github.com/ayunis-core/ayunis-core/commit/2e57bf6e65c9c8fcd40c34190c5de8ea3369969e))


### Bug Fixes

* **artifacts:** prevent PDF export navigation stalls (AYC-558) ([#1327](https://github.com/ayunis-core/ayunis-core/issues/1327)) ([9211bc3](https://github.com/ayunis-core/ayunis-core/commit/9211bc35ea65926a594508b9f2144c7ef5a4716d))
* **chat:** abort active run before thread deletion (AYC-688) ([#1337](https://github.com/ayunis-core/ayunis-core/issues/1337)) ([287e990](https://github.com/ayunis-core/ayunis-core/commit/287e990e95264faf7660e8961e9048b734f4928a))
* **chat:** keep tool activity open until assistant responds (AYC-000) ([#1364](https://github.com/ayunis-core/ayunis-core/issues/1364)) ([de7ed62](https://github.com/ayunis-core/ayunis-core/commit/de7ed62b3c5dc87b9d33b2dec7578448dd59bc88))
* **errors:** prevent internal details leaking from 5xx responses (AYC-440) ([#1366](https://github.com/ayunis-core/ayunis-core/issues/1366)) ([25adefe](https://github.com/ayunis-core/ayunis-core/commit/25adefefb62eb0230e0b5d3f0587af76975a7c57))
* **marketplace:** classify expected installation outages (AYC-720) ([#1370](https://github.com/ayunis-core/ayunis-core/issues/1370)) ([26ccc9b](https://github.com/ayunis-core/ayunis-core/commit/26ccc9bb9e3868f795d83e267082e1e11bc2f50e))
* **mistral:** accept string reference ids in streams (AYC-718) ([#1372](https://github.com/ayunis-core/ayunis-core/issues/1372)) ([d742d50](https://github.com/ayunis-core/ayunis-core/commit/d742d50865ba6918be8308672a2a3fad08c7d5e9))
* **models:** reject deleting models referenced by usage (AYC-716) ([#1369](https://github.com/ayunis-core/ayunis-core/issues/1369)) ([74996b7](https://github.com/ayunis-core/ayunis-core/commit/74996b7707c6ed9d1bf606b806e7715a0e2d3db8))
* **retrievers:** classify invalid Mistral OCR documents (AYC-615) ([#1328](https://github.com/ayunis-core/ayunis-core/issues/1328)) ([54fc494](https://github.com/ayunis-core/ayunis-core/commit/54fc4941062b5be2e2f8b163b92856995dde668b))
* **retrievers:** harden document processing failures (AYC-569) ([#1371](https://github.com/ayunis-core/ayunis-core/issues/1371)) ([7e7fc8e](https://github.com/ayunis-core/ayunis-core/commit/7e7fc8e517232ce4da2b7637a5581db85623ae94))
* **runs:** abort persistence when thread disappears (AYC-688) ([#1330](https://github.com/ayunis-core/ayunis-core/issues/1330)) ([428abcf](https://github.com/ayunis-core/ayunis-core/commit/428abcf4695bba65043ede3002635d4684801d62))
* **teams:** search org users server-side in add member picker (AYC-714) ([#1365](https://github.com/ayunis-core/ayunis-core/issues/1365)) ([ebb8ff6](https://github.com/ayunis-core/ayunis-core/commit/ebb8ff62651535eadf307f577f813566a3fae54b))
* **threads:** return not found for missing title updates (AYC-721) ([#1368](https://github.com/ayunis-core/ayunis-core/issues/1368)) ([d56aa06](https://github.com/ayunis-core/ayunis-core/commit/d56aa06abfcd403274cab125a66e38817d177e95))


### Performance Improvements

* **anonymize:** reduce analysis queue latency (AYC-662) ([#1373](https://github.com/ayunis-core/ayunis-core/issues/1373)) ([171e4c4](https://github.com/ayunis-core/ayunis-core/commit/171e4c42a53c08a03ca19f33a527f4e1a94b90dd))


### Code Refactoring

* **auth:** centralize frontend authorization checks (AYC-657) ([#1248](https://github.com/ayunis-core/ayunis-core/issues/1248)) ([8daf25b](https://github.com/ayunis-core/ayunis-core/commit/8daf25bb031b9ebf8fa09c528a6853ce161c3b51))


### Miscellaneous

* **agent-skills:** update skills AYC-000 ([#1363](https://github.com/ayunis-core/ayunis-core/issues/1363)) ([f203c29](https://github.com/ayunis-core/ayunis-core/commit/f203c29d3955a4191249c41dbeeea23f6c46db30))
* **seed:** seed academy content and certificate states (AYC-253) ([#1324](https://github.com/ayunis-core/ayunis-core/issues/1324)) ([3ba1345](https://github.com/ayunis-core/ayunis-core/commit/3ba13451c2e03e4bce7fe3f76c8a1695000c3f98))

## [2.24.0](https://github.com/ayunis-core/ayunis-core/compare/v2.23.1...v2.24.0) (2026-08-11)


### Features

* **webhooks:** emit product usage events (AYC-475) ([#1339](https://github.com/ayunis-core/ayunis-core/issues/1339)) ([4b431fc](https://github.com/ayunis-core/ayunis-core/commit/4b431fc95abbcaf560626d8619d2207b54da803e))


### Bug Fixes

* **anonymization:** reject oversize input before service call (AYC-692) ([#1332](https://github.com/ayunis-core/ayunis-core/issues/1332)) ([c98d589](https://github.com/ayunis-core/ayunis-core/commit/c98d589ab571d18389f91b377601431233f9274e))
* **chat:** preserve new chat layout with reduced motion (AYC-000) ([#1354](https://github.com/ayunis-core/ayunis-core/issues/1354)) ([2c13949](https://github.com/ayunis-core/ayunis-core/commit/2c13949d55aa6f8d03f6ec57a3fb91208f7fc74e))
* **mcp:** reuse connections across operations (AYC-571) ([#1331](https://github.com/ayunis-core/ayunis-core/issues/1331)) ([e72edd7](https://github.com/ayunis-core/ayunis-core/commit/e72edd766bfde70669979e282e3eb59af5d2096d))
* **models:** handle duplicate language model updates (AYC-696) ([#1326](https://github.com/ayunis-core/ayunis-core/issues/1326)) ([535f543](https://github.com/ayunis-core/ayunis-core/commit/535f5435b102351fa9192aa2d342df5b97cdfa7c))
* **models:** migrate azure chat inference to v1 (AYC-708) ([#1336](https://github.com/ayunis-core/ayunis-core/issues/1336)) ([b325440](https://github.com/ayunis-core/ayunis-core/commit/b3254403cdb481ba17c757d8d85ad88dbdfae535))
* **models:** show granular catalog error toasts (AYC-696) ([#1338](https://github.com/ayunis-core/ayunis-core/issues/1338)) ([39ab845](https://github.com/ayunis-core/ayunis-core/commit/39ab84502831af865354f7821cca23f8b5ba7cd6))
* **openai-compat:** return partial text at token limit (AYC-697) ([#1334](https://github.com/ayunis-core/ayunis-core/issues/1334)) ([a13c8c7](https://github.com/ayunis-core/ayunis-core/commit/a13c8c74fb80b8b3ae2023c52fa4032c602dd9d4))
* **threads:** avoid Cartesian thread detail query (AYC-661) ([#1325](https://github.com/ayunis-core/ayunis-core/issues/1325)) ([abf4b10](https://github.com/ayunis-core/ayunis-core/commit/abf4b107c54ca41d569ccb9a8b37cf7a246c5966))
* **threads:** load data source details separately (AYC-000) ([#1355](https://github.com/ayunis-core/ayunis-core/issues/1355)) ([6fcd215](https://github.com/ayunis-core/ayunis-core/commit/6fcd215146900e2a7f6d89d50971048ac1c1f5e9))


### Miscellaneous

* **dev:** make anonymisation service opt-in (AYC-000) ([#1356](https://github.com/ayunis-core/ayunis-core/issues/1356)) ([f72efa1](https://github.com/ayunis-core/ayunis-core/commit/f72efa1f74af202ae5119c72a868fbd963a7b70e))


### CI/CD

* **staging:** prune obsolete build cache before deploy (AYC-000) ([#1357](https://github.com/ayunis-core/ayunis-core/issues/1357)) ([c9893db](https://github.com/ayunis-core/ayunis-core/commit/c9893dbb402c9d7a5728a85c8f84e55b969e8798))

## [2.23.1](https://github.com/ayunis-core/ayunis-core/compare/v2.23.0...v2.23.1) (2026-08-10)


### CI/CD

* centralize pull-based deploy safeguards (AYC-589) ([#1226](https://github.com/ayunis-core/ayunis-core/issues/1226)) ([62d39f4](https://github.com/ayunis-core/ayunis-core/commit/62d39f4dd5aa7713ca45dd9b5ff6436c6a027bbb))
* switch internal and production deploys to ghcr image pulls (AYC-589) ([#1194](https://github.com/ayunis-core/ayunis-core/issues/1194)) ([76d66fb](https://github.com/ayunis-core/ayunis-core/commit/76d66fbde436e8d0610ed30fbd9f445eb102b3d0))

## [2.23.0](https://github.com/ayunis-core/ayunis-core/compare/v2.22.2...v2.23.0) (2026-08-10)


### Features

* **anonymization:** add a global allow list maintained by super admins (AYC-446) ([#1284](https://github.com/ayunis-core/ayunis-core/issues/1284)) ([e1d4765](https://github.com/ayunis-core/ayunis-core/commit/e1d47656af5224b05904bad73cb0a36b13dec579))
* **api-keys:** disable api key creation without usage-based subscription (AYC-284) ([#1280](https://github.com/ayunis-core/ayunis-core/issues/1280)) ([73f75aa](https://github.com/ayunis-core/ayunis-core/commit/73f75aa1eb284f0c71c07b31560e5afb426bc613))
* **artifacts:** spreadsheet artifacts with live excel formulas (AYC-153) ([#1061](https://github.com/ayunis-core/ayunis-core/issues/1061)) ([92f789f](https://github.com/ayunis-core/ayunis-core/commit/92f789f5603f88fb98f8e66a76bed89ce4fca3eb))
* **config:** validate environment variables at boot (AYC-398) ([#1266](https://github.com/ayunis-core/ayunis-core/issues/1266)) ([c6cbbcb](https://github.com/ayunis-core/ayunis-core/commit/c6cbbcbf867b948d6c8e683a99220f94af37b11e))
* **image-generation:** let the model select which uploaded images to reference (AYC-680) ([#1304](https://github.com/ayunis-core/ayunis-core/issues/1304)) ([e7ae236](https://github.com/ayunis-core/ayunis-core/commit/e7ae2361ff98948c55e2174006d486fb555d5473))
* **image-generation:** pass reference images to the image model (AYC-680) ([#1279](https://github.com/ayunis-core/ayunis-core/issues/1279)) ([8bf637d](https://github.com/ayunis-core/ayunis-core/commit/8bf637d9ff9e6e02c7ac526118669b496955e663))
* **models:** super-admin managed model descriptions (AYC-271) ([#934](https://github.com/ayunis-core/ayunis-core/issues/934)) ([83cd986](https://github.com/ayunis-core/ayunis-core/commit/83cd98649220109b01be6abdff3b82f40b12baa6))
* **runs:** increase agent run iteration limit to 50 (AYC-577) ([#1269](https://github.com/ayunis-core/ayunis-core/issues/1269)) ([856028f](https://github.com/ayunis-core/ayunis-core/commit/856028f6ec2cb29dbbea73281f39afef36239a62))
* **storage:** add orphan-blob sweeper for nonexistent org prefixes (AYC-499) ([#1311](https://github.com/ayunis-core/ayunis-core/issues/1311)) ([1bb13bd](https://github.com/ayunis-core/ayunis-core/commit/1bb13bdadc80c3dea739d827efbd798a3b577954))
* **welcome-video:** welcome video pop-up after onboarding (AYC-407) ([#1114](https://github.com/ayunis-core/ayunis-core/issues/1114)) ([9bb7ff3](https://github.com/ayunis-core/ayunis-core/commit/9bb7ff32c025b166918baecc449680f0edefa3b5))


### Bug Fixes

* **academy:** cap lesson video width and move module list to a side panel (AYC-648) ([#1264](https://github.com/ayunis-core/ayunis-core/issues/1264)) ([64c6a92](https://github.com/ayunis-core/ayunis-core/commit/64c6a9250276c9a295be55b376f94b7af6f8b269))
* **admin:** make removing a user credit limit discoverable in the dialog (AYC-482) ([#1313](https://github.com/ayunis-core/ayunis-core/issues/1313)) ([dc50328](https://github.com/ayunis-core/ayunis-core/commit/dc50328d632dcb1f939ae884d06ed9b442f8ef28))
* **agent-runtime:** validate display-only tool input before ending the loop (AYC-675) ([#1277](https://github.com/ayunis-core/ayunis-core/issues/1277)) ([c7bda66](https://github.com/ayunis-core/ayunis-core/commit/c7bda66a507523333b5b0ca0134cbfb7a4f45c94))
* **artifacts:** preserve line-height and margin in Word export (AYC-689) ([#1310](https://github.com/ayunis-core/ayunis-core/issues/1310)) ([8fc7645](https://github.com/ayunis-core/ayunis-core/commit/8fc76457eb46f8c227ae4ce2813f6675f8e7bd31))
* **charts:** capture full width when downloading wide charts (AYC-532) ([#1308](https://github.com/ayunis-core/ayunis-core/issues/1308)) ([5164509](https://github.com/ayunis-core/ayunis-core/commit/51645097ed85b424ebc328cde19d02d1568a4b13))
* **chat:** consistent cross-browser chat layout and Edge-safe model flags (AYC-500) ([#1312](https://github.com/ayunis-core/ayunis-core/issues/1312)) ([b025d1e](https://github.com/ayunis-core/ayunis-core/commit/b025d1e3a380f59ca7e457172dd29b9eb9605e7c))
* **chat:** show model-unavailable notice instead of hiding chat input (AYC-666) ([#1273](https://github.com/ayunis-core/ayunis-core/issues/1273)) ([c5cc0c7](https://github.com/ayunis-core/ayunis-core/commit/c5cc0c76445c499ed6df138e2b2ad2339b6104dd))
* **chat:** show one widget for repeated edits of the same artifact (AYC-476) ([#1275](https://github.com/ayunis-core/ayunis-core/issues/1275)) ([4fa114a](https://github.com/ayunis-core/ayunis-core/commit/4fa114ac005623719d544ce38946acf8bd4299d3))
* **code-execution:** tolerate a missing sandbox image at runtime (AYC-600) ([#1274](https://github.com/ayunis-core/ayunis-core/issues/1274)) ([c2d6525](https://github.com/ayunis-core/ayunis-core/commit/c2d6525a20d78946e70387550ae5f048c8f0e6b4))
* **deps:** apply layer-boundary rules to nested module groups (AYC-335) ([#1263](https://github.com/ayunis-core/ayunis-core/issues/1263)) ([5a0a468](https://github.com/ayunis-core/ayunis-core/commit/5a0a468e3a2146804579a8a3d3f107bfb97afa30))
* **dev:** make local supervisor health-aware (AYC-633) ([#1252](https://github.com/ayunis-core/ayunis-core/issues/1252)) ([45d9ff9](https://github.com/ayunis-core/ayunis-core/commit/45d9ff9cea148e6f3999e6c7f7c2c76bdb6f65db))
* **models:** raise output-token budget for Claude (direct Anthropic + Bedrock) (AYC-674) ([#1319](https://github.com/ayunis-core/ayunis-core/issues/1319)) ([19e3f13](https://github.com/ayunis-core/ayunis-core/commit/19e3f1391cdb395ef36b05d733740358823c8252))
* **models:** resolve defaults to effective team permits (AYC-531) ([#1316](https://github.com/ayunis-core/ayunis-core/issues/1316)) ([20fdc1d](https://github.com/ayunis-core/ayunis-core/commit/20fdc1d614bdd4df64d7a01ec9cef8339339cf0e))
* **models:** route azure image edits through the model deployment (AYC-680) ([#1303](https://github.com/ayunis-core/ayunis-core/issues/1303)) ([f26b0c5](https://github.com/ayunis-core/ayunis-core/commit/f26b0c524a837dbaa3062c3fd184536cf43facd0))
* **models:** use image-capable Azure API version (AYC-680) ([#1317](https://github.com/ayunis-core/ayunis-core/issues/1317)) ([737e321](https://github.com/ayunis-core/ayunis-core/commit/737e3218c3f54d5904d48fcaf41d03a6754c8752))
* **observability:** drop raw transport duplicates of classified provider failures (AYC-616) ([#1258](https://github.com/ayunis-core/ayunis-core/issues/1258)) ([f30fa8a](https://github.com/ayunis-core/ayunis-core/commit/f30fa8a4f6219cffd2fed86d25be954ebd0a45a7))
* **rag:** sanitize embedding payload text to well-formed unicode (AYC-670) ([#1256](https://github.com/ayunis-core/ayunis-core/issues/1256)) ([eda86a9](https://github.com/ayunis-core/ayunis-core/commit/eda86a90fde8e8b61508f0c749eb3eff3753a007))
* **runs:** retry provider streams that complete without any output (AYC-678) ([#1270](https://github.com/ayunis-core/ayunis-core/issues/1270)) ([3cb6b59](https://github.com/ayunis-core/ayunis-core/commit/3cb6b5926c738452354f2bf2177dd1b7b5518064))
* **runs:** retry token-limit truncated tool calls before durable output (AYC-669) ([#1257](https://github.com/ayunis-core/ayunis-core/issues/1257)) ([3922eaf](https://github.com/ayunis-core/ayunis-core/commit/3922eaf59ea548a035d950c5e15f8e793bdca412))
* **runs:** surface real image-generation errors instead of a generic failure (AYC-562) ([#1278](https://github.com/ayunis-core/ayunis-core/issues/1278)) ([0ea94ec](https://github.com/ayunis-core/ayunis-core/commit/0ea94ec52dd64f193e36e6578bbc2f4ee59b2bf0))
* **skills:** grant knowledge base access via shared skills (AYC-13) ([#1272](https://github.com/ayunis-core/ayunis-core/issues/1272)) ([6dbbcb7](https://github.com/ayunis-core/ayunis-core/commit/6dbbcb7a6fca85dd72fddf0d72b890e6926f205c))
* **sources:** use target org for processing cleanup (AYC-497) ([#1315](https://github.com/ayunis-core/ayunis-core/issues/1315)) ([eb40bae](https://github.com/ayunis-core/ayunis-core/commit/eb40bae8fff8c6a4a78d92a05825653734607887))
* **tools:** validate display-only tool params so bad calendar dates reach the model, not a crash (AYC-675) ([#1276](https://github.com/ayunis-core/ayunis-core/issues/1276)) ([5e30477](https://github.com/ayunis-core/ayunis-core/commit/5e30477da33bf65e5a68d926eee6693ef7e56f05))
* **uploads:** preserve special characters in uploaded document names ([#1309](https://github.com/ayunis-core/ayunis-core/issues/1309)) ([c911823](https://github.com/ayunis-core/ayunis-core/commit/c911823178fe48c8675399ead0123dd269ab3d21))
* use shortDescription on integration install card ([#1268](https://github.com/ayunis-core/ayunis-core/issues/1268)) ([5cff407](https://github.com/ayunis-core/ayunis-core/commit/5cff4078938bf8a8646702b5b2fc91a5b3b85f24))
* **welcome-video:** backfill existing users as seen (AYC-407) ([#1260](https://github.com/ayunis-core/ayunis-core/issues/1260)) ([94b5312](https://github.com/ayunis-core/ayunis-core/commit/94b531256fabb53d74374bcd7ac92148e2f70937))


### Code Refactoring

* **skills:** extract relation sync helper in skill repository update (AYC-13) ([#1271](https://github.com/ayunis-core/ayunis-core/issues/1271)) ([dce318c](https://github.com/ayunis-core/ayunis-core/commit/dce318cac29c3bd11abaf60b88acfba2354bc2b5))
* **ui:** extract primitives into workspace package (AYC-667) ([#1254](https://github.com/ayunis-core/ayunis-core/issues/1254)) ([776d0ec](https://github.com/ayunis-core/ayunis-core/commit/776d0ec640a7b66f1c42e852201b145c92cd16e9))
* **usage:** decouple repository from query use cases (AYC-334) ([#1314](https://github.com/ayunis-core/ayunis-core/issues/1314)) ([7897b40](https://github.com/ayunis-core/ayunis-core/commit/7897b40a39a1ac7a701710c18c515535d9417295))


### Documentation

* **agents:** fix broken ARCHITECTURE.md link in agent guidelines (AYC-000) ([#1318](https://github.com/ayunis-core/ayunis-core/issues/1318)) ([d39eb90](https://github.com/ayunis-core/ayunis-core/commit/d39eb90ecd6fdf4e7194bda4b14ce323df8cd2f0))


### Tests

* **frontend:** fix teams setup and run suite in CI (AYC-667) ([#1255](https://github.com/ayunis-core/ayunis-core/issues/1255)) ([2840626](https://github.com/ayunis-core/ayunis-core/commit/2840626d1396cc8570806788a8c32a27aed6a0cb))


### Miscellaneous

* **infra:** remove dozzle from the docker stack (AYC-687) ([#1286](https://github.com/ayunis-core/ayunis-core/issues/1286)) ([40f9136](https://github.com/ayunis-core/ayunis-core/commit/40f9136df3d88431c618c17f7119f61e956dc4c2))
* **tooling:** build workspace packages in worktrees (AYC-000) ([#1305](https://github.com/ayunis-core/ayunis-core/issues/1305)) ([8ea9efb](https://github.com/ayunis-core/ayunis-core/commit/8ea9efb4ce9e73802ccd51c2eab426a31f28b3bf))

## [2.22.2](https://github.com/ayunis-core/ayunis-core/compare/v2.22.1...v2.22.2) (2026-08-05)


### Bug Fixes

* **anonymization:** classify anonymize-service timeouts under the provider taxonomy (AYC-654) ([#1241](https://github.com/ayunis-core/ayunis-core/issues/1241)) ([150fc29](https://github.com/ayunis-core/ayunis-core/commit/150fc290b61195d2b253d8541256a2c12727df62))
* **mcp:** classify SDK timeouts and aborts as MCP_CONNECTION_TIMEOUT (AYC-651) ([#1238](https://github.com/ayunis-core/ayunis-core/issues/1238)) ([8fae486](https://github.com/ayunis-core/ayunis-core/commit/8fae486931f838ed33e5af00e5b64f5f9c48da75))
* **models:** route transient provider transport failures through the taxonomy with retry (AYC-653) ([#1240](https://github.com/ayunis-core/ayunis-core/issues/1240)) ([9e78572](https://github.com/ayunis-core/ayunis-core/commit/9e78572b6bbda11cff6dc3b2d34253e0d2cd3565))
* **observability:** separate appsignal staging environment via APPSIGNAL_APP_ENV override (AYC-480) ([#1250](https://github.com/ayunis-core/ayunis-core/issues/1250)) ([4f72cc3](https://github.com/ayunis-core/ayunis-core/commit/4f72cc30121a7b85b44854b0d51722b0aee00df1))
* **retrievers:** classify remaining Mistral OCR failures and stop pointless retries (AYC-655) ([#1242](https://github.com/ayunis-core/ayunis-core/issues/1242)) ([76e61c1](https://github.com/ayunis-core/ayunis-core/commit/76e61c1fc39e812bff14505656bd2cf9e5c2bced))

## [2.22.1](https://github.com/ayunis-core/ayunis-core/compare/v2.22.0...v2.22.1) (2026-08-05)


### Bug Fixes

* **chat-ui:** remove duplicate rename pencil icon from chat header (AYC-521) ([#1243](https://github.com/ayunis-core/ayunis-core/issues/1243)) ([0b5546b](https://github.com/ayunis-core/ayunis-core/commit/0b5546bd44f54d9c21ae08199e585c567440be71))
* **chat-ui:** show a clear timeout message when the model stream stalls (AYC-665) ([#1247](https://github.com/ayunis-core/ayunis-core/issues/1247)) ([d6e397a](https://github.com/ayunis-core/ayunis-core/commit/d6e397a7d7783e66db698cfadf59daef0c90fd0c))
* **models:** stop stalling out healthy reasoning streams after 45s (AYC-665) ([#1245](https://github.com/ayunis-core/ayunis-core/issues/1245)) ([92ca2a0](https://github.com/ayunis-core/ayunis-core/commit/92ca2a0ff6e481bf04b97e28ad6e13c56e16c777))
* **runs:** retry once when a provider stream stalls before output (AYC-652) ([#1246](https://github.com/ayunis-core/ayunis-core/issues/1246)) ([7cb48f4](https://github.com/ayunis-core/ayunis-core/commit/7cb48f4daf5137e959fbb81793c4bd652ddaf3f5))

## [2.22.0](https://github.com/ayunis-core/ayunis-core/compare/v2.21.1...v2.22.0) (2026-08-04)


### Features

* **auth:** add roles & permissions admin UI with MANAGER role (AYC-347) ([02a5db6](https://github.com/ayunis-core/ayunis-core/commit/02a5db6c42268ff6c67f5817f72d912c126ae73c))
* **auth:** add roles & permissions admin UI with MANAGER role (AYC-347) ([#1151](https://github.com/ayunis-core/ayunis-core/issues/1151)) ([c671cad](https://github.com/ayunis-core/ayunis-core/commit/c671cadf1e3af58b2c38cff535c9b0bfc0c23246))
* **auth:** gate skill & knowledge-base edit/delete/share controls by permission (AYC-347) ([ffa27a4](https://github.com/ayunis-core/ayunis-core/commit/ffa27a42e9c7c3897effd942cee685f73ca850a7))
* **auth:** gate skill & knowledge-base edit/delete/share controls by permission (AYC-347) ([#1154](https://github.com/ayunis-core/ayunis-core/issues/1154)) ([a3e2943](https://github.com/ayunis-core/ayunis-core/commit/a3e29436da83248133e7bd61daa38a2088328cbb))
* **auth:** give managers permission-scoped access to settings (AYC-347) ([952e5e9](https://github.com/ayunis-core/ayunis-core/commit/952e5e96c7a4268de76f6555955e57b9048c666a))
* **auth:** give managers permission-scoped access to settings (AYC-347) ([#1153](https://github.com/ayunis-core/ayunis-core/issues/1153)) ([0189824](https://github.com/ayunis-core/ayunis-core/commit/0189824b33a614153b7618670271b084e5e34bbb))
* **auth:** hide create controls from members without the permission (AYC-347) ([e6f83a4](https://github.com/ayunis-core/ayunis-core/commit/e6f83a4980ee9219f36efc2a8c1542347477c22c))
* **auth:** hide create controls from members without the permission (AYC-347) ([#1152](https://github.com/ayunis-core/ayunis-core/issues/1152)) ([3560439](https://github.com/ayunis-core/ayunis-core/commit/356043932f0371d83fa91cedaae6dd924cc77447))
* **mcp:** add per-user OAuth authorization (AYC-205) ([#1230](https://github.com/ayunis-core/ayunis-core/issues/1230)) ([a5663e3](https://github.com/ayunis-core/ayunis-core/commit/a5663e3da7d9506095b40b2449fd2adea9abbedb))


### Bug Fixes

* **runs:** stop endless loops from repeatedly failing tool calls (AYC-646) ([#1236](https://github.com/ayunis-core/ayunis-core/issues/1236)) ([393539e](https://github.com/ayunis-core/ayunis-core/commit/393539e726f318ceaa02e3b7acd215f128ab6e0e))


### Documentation

* **architecture:** document the RBAC / permissions approach (AYC-347) ([03e993a](https://github.com/ayunis-core/ayunis-core/commit/03e993a834e56f8411bd839684869262720f1b26))
* **architecture:** document the RBAC / permissions approach (AYC-347) ([#1155](https://github.com/ayunis-core/ayunis-core/issues/1155)) ([774fe4e](https://github.com/ayunis-core/ayunis-core/commit/774fe4edf1630d173144acefeff4eccc9859f2f1))
* **skills:** sync agentfiles updates (AYC-000) ([#1232](https://github.com/ayunis-core/ayunis-core/issues/1232)) ([e908f91](https://github.com/ayunis-core/ayunis-core/commit/e908f910c983e05ff2a0c77bda7ad2424b6e7158))

## [2.21.1](https://github.com/ayunis-core/ayunis-core/compare/v2.21.0...v2.21.1) (2026-08-03)


### Bug Fixes

* **agent-runtime:** acknowledge displayed tools before user input (AYC-000) ([#1227](https://github.com/ayunis-core/ayunis-core/issues/1227)) ([6cdaba1](https://github.com/ayunis-core/ayunis-core/commit/6cdaba11fda6d5ba41c61dc30fa0f0c68050bf51))
* **chat-input:** render source filenames correctly (AYC-000) ([#1228](https://github.com/ayunis-core/ayunis-core/issues/1228)) ([ff2ac85](https://github.com/ayunis-core/ayunis-core/commit/ff2ac85911219d6ea6f45b1cca60c19cbedd5b5c))

## [2.21.0](https://github.com/ayunis-core/ayunis-core/compare/v2.20.1...v2.21.0) (2026-08-03)


### Features

* **academy:** open landing page from sidebar when add-on inactive (AYC-596) ([#1202](https://github.com/ayunis-core/ayunis-core/issues/1202)) ([2dc5dc4](https://github.com/ayunis-core/ayunis-core/commit/2dc5dc48e093869399582f16b317eb513b76527e))
* **academy:** require the AI certificate for core chat (AYC-597) ([#1208](https://github.com/ayunis-core/ayunis-core/issues/1208)) ([7d853db](https://github.com/ayunis-core/ayunis-core/commit/7d853db7628b7b316b74beadb5ef5715951d6f82))


### Bug Fixes

* **academy:** use formal German address in certificate gate copy (AYC-597) ([#1224](https://github.com/ayunis-core/ayunis-core/issues/1224)) ([5d1c324](https://github.com/ayunis-core/ayunis-core/commit/5d1c324e7666fb89eaf93976740619aa31bec2b4))
* **admin-settings:** rename the academy sidebar item to Academy (AYC-000) ([#1210](https://github.com/ayunis-core/ayunis-core/issues/1210)) ([56394ea](https://github.com/ayunis-core/ayunis-core/commit/56394eaa3dbf1a7e0d2c602abf0517e6708c23fc))
* **anonymize:** install cpu-only torch (AYC-589) ([#1205](https://github.com/ayunis-core/ayunis-core/issues/1205)) ([ddb2044](https://github.com/ayunis-core/ayunis-core/commit/ddb2044f5f01898a965385ea252ec4fedc802f14))
* **chat:** preserve chronological timeline order (AYC-634) ([#1223](https://github.com/ayunis-core/ayunis-core/issues/1223)) ([6d32127](https://github.com/ayunis-core/ayunis-core/commit/6d32127165746ae3d98e5a561dc23966acadf0f1))
* **dev:** harden local stack startup (AYC-000) ([#1225](https://github.com/ayunis-core/ayunis-core/issues/1225)) ([6003f94](https://github.com/ayunis-core/ayunis-core/commit/6003f941a6cd5c9ca69293e83ea4126a5350bfbc))
* **mcp:** stop aborted mcp requests and cache capability discovery (AYC-000) ([#1201](https://github.com/ayunis-core/ayunis-core/issues/1201)) ([0a9031f](https://github.com/ayunis-core/ayunis-core/commit/0a9031f67a967eab82503d83813e5a0f21a4b8a4))
* **openai-compat:** strip strict-mode nulls from outbound tool calls (AYC-000) ([#1178](https://github.com/ayunis-core/ayunis-core/issues/1178)) ([4cc9126](https://github.com/ayunis-core/ayunis-core/commit/4cc9126bd44fcfc6f3523019dc8927162316181e))
* **sources:** surface distinct error when no embedding model is permitted (AYC-603) ([#1209](https://github.com/ayunis-core/ayunis-core/issues/1209)) ([6fbdb9c](https://github.com/ayunis-core/ayunis-core/commit/6fbdb9cb82a08eba9f15c1bbcb3e91dfc2b1cdb4))
* **tools:** prevent fabricated optional params in strict tool calling (AYC-413) ([#1030](https://github.com/ayunis-core/ayunis-core/issues/1030)) ([dc61a63](https://github.com/ayunis-core/ayunis-core/commit/dc61a63229f2e7c2fcd55ce2ef6a68b6ef661524))


### Performance Improvements

* **sources:** move xlsx parsing off the event loop (AYC-491) ([#1096](https://github.com/ayunis-core/ayunis-core/issues/1096)) ([16f7ff4](https://github.com/ayunis-core/ayunis-core/commit/16f7ff47bdf2fde7d2fc87f726f55655d40d056e))


### Documentation

* record why the ghcr cleanup action version is load-bearing (AYC-589) ([#1200](https://github.com/ayunis-core/ayunis-core/issues/1200)) ([0c131c9](https://github.com/ayunis-core/ayunis-core/commit/0c131c935167a7e4030ad58538c4d4f4f3a9b25a))


### CI/CD

* make deploy scripts actually abort on error (AYC-589) ([#1196](https://github.com/ayunis-core/ayunis-core/issues/1196)) ([bbf4d4a](https://github.com/ayunis-core/ayunis-core/commit/bbf4d4aa6248aacb6925d197f34eacf0a20d033a))
* move image build cache from gha to ghcr (AYC-589) ([#1204](https://github.com/ayunis-core/ayunis-core/issues/1204)) ([820e545](https://github.com/ayunis-core/ayunis-core/commit/820e545aba395f7b7126d9e8e5a68da9e75be64f))
* narrow deploy image cleanup to the core repositories (AYC-589) ([#1199](https://github.com/ayunis-core/ayunis-core/issues/1199)) ([0e52ffe](https://github.com/ayunis-core/ayunis-core/commit/0e52ffea04c2fb6e383b51ea512eb5f1f545a97d))
* publish multi-arch core images for amd64 and arm64 (AYC-589) ([#1198](https://github.com/ayunis-core/ayunis-core/issues/1198)) ([578b1c3](https://github.com/ayunis-core/ayunis-core/commit/578b1c3f3d1fd419225e1b1be03dab3caa2fbee7))
* reclaim disk before pulling images on staging (AYC-589) ([#1203](https://github.com/ayunis-core/ayunis-core/issues/1203)) ([68f647d](https://github.com/ayunis-core/ayunis-core/commit/68f647dc6e25914c75296a6c6b4e0d9a8413e4a6))
* switch staging deploys to ghcr image pulls (AYC-589) ([#1193](https://github.com/ayunis-core/ayunis-core/issues/1193)) ([28ba734](https://github.com/ayunis-core/ayunis-core/commit/28ba7349e21e35dbfb9ab21ea601a3fad53d1c12))

## [2.20.1](https://github.com/ayunis-core/ayunis-core/compare/v2.20.0...v2.20.1) (2026-07-30)


### Code Refactoring

* **code-execution:** pull pinned sandbox image instead of building at startup (AYC-588) ([#1180](https://github.com/ayunis-core/ayunis-core/issues/1180)) ([bfaa56f](https://github.com/ayunis-core/ayunis-core/commit/bfaa56fb72228ed2c55c00733819c1054ee577d1))
* **frontend:** inject env config at runtime instead of build time (AYC-588) ([#1179](https://github.com/ayunis-core/ayunis-core/issues/1179)) ([4306219](https://github.com/ayunis-core/ayunis-core/commit/4306219fa7a047a3f571706317cf41fe3e09eab0))


### CI/CD

* add release compose overlay and ghcr cleanup workflow (AYC-588) ([#1182](https://github.com/ayunis-core/ayunis-core/issues/1182)) ([058178f](https://github.com/ayunis-core/ayunis-core/commit/058178f01fa821648e081b674d2d9a883f9888a8))
* publish core images to ghcr on main and release tags (AYC-588) ([#1181](https://github.com/ayunis-core/ayunis-core/issues/1181)) ([e7ea22c](https://github.com/ayunis-core/ayunis-core/commit/e7ea22c88b9af8834efedd340ed83e234be8ffdb))

## [2.20.0](https://github.com/ayunis-core/ayunis-core/compare/v2.19.0...v2.20.0) (2026-07-30)


### Features

* **academy:** always show academy with landing placeholder for non-customers (AYC-341) ([#1175](https://github.com/ayunis-core/ayunis-core/issues/1175)) ([fa87387](https://github.com/ayunis-core/ayunis-core/commit/fa8738737f3cf6cf5ed1ff4469bc5ff667f3e25e))
* **observability:** group external provider failures into a stable error taxonomy (AYC-538) ([#1131](https://github.com/ayunis-core/ayunis-core/issues/1131)) ([46a7e6e](https://github.com/ayunis-core/ayunis-core/commit/46a7e6ef7e7a633c25921ffa3b93dde0125ac222))
* **users:** export all users with role column (AYC-582) ([#1174](https://github.com/ayunis-core/ayunis-core/issues/1174)) ([142f7bf](https://github.com/ayunis-core/ayunis-core/commit/142f7bfba45595f752a4243852e245448d6fa236))


### Bug Fixes

* **retrievers:** classify unreadable documents as unprocessable, not server failures (AYC-538) ([#1177](https://github.com/ayunis-core/ayunis-core/issues/1177)) ([ed48acc](https://github.com/ayunis-core/ayunis-core/commit/ed48acc39abb6f317c513d7662afd911df60af6a))

## [2.19.0](https://github.com/ayunis-core/ayunis-core/compare/v2.18.2...v2.19.0) (2026-07-29)


### Features

* **credit-alerts:** add budget threshold evaluation and warning emails (AYC-360) ([4ba12ef](https://github.com/ayunis-core/ayunis-core/commit/4ba12ef1ed3ba70429d32b98cf4cb5ce2df0c8ee))
* **credit-alerts:** add budget-alert notification persistence (AYC-360) ([4ba12ef](https://github.com/ayunis-core/ayunis-core/commit/4ba12ef1ed3ba70429d32b98cf4cb5ce2df0c8ee))
* **credit-alerts:** wire daily budget-alerts cron and module (AYC-360) ([4ba12ef](https://github.com/ayunis-core/ayunis-core/commit/4ba12ef1ed3ba70429d32b98cf4cb5ce2df0c8ee))
* **email-templates:** add budget-warning email template (AYC-360) ([4ba12ef](https://github.com/ayunis-core/ayunis-core/commit/4ba12ef1ed3ba70429d32b98cf4cb5ce2df0c8ee))
* **users:** add org-admins lookup use case (AYC-360) ([4ba12ef](https://github.com/ayunis-core/ayunis-core/commit/4ba12ef1ed3ba70429d32b98cf4cb5ce2df0c8ee))


### Bug Fixes

* **anonymize:** serve pii analysis off the event loop (AYC-561) ([#1173](https://github.com/ayunis-core/ayunis-core/issues/1173)) ([d5a3e0b](https://github.com/ayunis-core/ayunis-core/commit/d5a3e0bb03f0bd5c33cce1f1c508509c10f8b8f6))
* **docker:** raise app heap and container resource limits (AYC-000) ([#1172](https://github.com/ayunis-core/ayunis-core/issues/1172)) ([68d3e64](https://github.com/ayunis-core/ayunis-core/commit/68d3e6457c7c47bcef60e5999a07fc6b4e452df0))
* **models:** detect stalled provider streams in seconds, not minutes (AYC-565) ([#1168](https://github.com/ayunis-core/ayunis-core/issues/1168)) ([dbb0ca4](https://github.com/ayunis-core/ayunis-core/commit/dbb0ca4802321149b810535555d81487bdcd4145))
* **models:** return 404 instead of 403 for a non-existent model id (AYC-567) ([#1165](https://github.com/ayunis-core/ayunis-core/issues/1165)) ([fb48b4d](https://github.com/ayunis-core/ayunis-core/commit/fb48b4d5a64a2e67cacc2c6a5e96424c0f485a45))
* **sources:** stop reporting expected queue-job failures as incidents (AYC-564) ([#1169](https://github.com/ayunis-core/ayunis-core/issues/1169)) ([a7da237](https://github.com/ayunis-core/ayunis-core/commit/a7da237f810d07c29b3bb92c699e11cc6d3e56f5))
* **storage:** retry transient object downloads instead of double round-tripping (AYC-568) ([#1170](https://github.com/ayunis-core/ayunis-core/issues/1170)) ([a1aaffe](https://github.com/ayunis-core/ayunis-core/commit/a1aaffecfe77b31d57c000c1b0505c5cbcdc789a))
* **storage:** stop leaking object paths and upstream errors to clients (AYC-568) ([#1166](https://github.com/ayunis-core/ayunis-core/issues/1166)) ([8489001](https://github.com/ayunis-core/ayunis-core/commit/84890012612692a5bb65272391fa54cf9a7e98b6))

## [2.18.2](https://github.com/ayunis-core/ayunis-core/compare/v2.18.1...v2.18.2) (2026-07-28)


### Bug Fixes

* **app:** accept larger json bodies and return 413 for oversized ones (AYC-553) ([#1157](https://github.com/ayunis-core/ayunis-core/issues/1157)) ([4e1e09f](https://github.com/ayunis-core/ayunis-core/commit/4e1e09f7f8ae5446bfc5580220b4020f30886e27))
* **app:** bound db pool and statement time (AYC-491) ([#1095](https://github.com/ayunis-core/ayunis-core/issues/1095)) ([01fd154](https://github.com/ayunis-core/ayunis-core/commit/01fd154df3f45d5346781eac759e9649eb916a9c))
* **chat:** show a clear error when an image exceeds the provider size limit (AYC-473) ([#1089](https://github.com/ayunis-core/ayunis-core/issues/1089)) ([ae56b8b](https://github.com/ayunis-core/ayunis-core/commit/ae56b8bce905500642fff65695380ed379346f57))
* **observability:** stop reporting aborted mcp listening streams (AYC-555) ([#1156](https://github.com/ayunis-core/ayunis-core/issues/1156)) ([4b0466d](https://github.com/ayunis-core/ayunis-core/commit/4b0466d5197ced181993995363479b06d04dbe49))
* **retrievers:** recover when a deduplicated mistral upload is deleted mid-flight (AYC-556) ([#1159](https://github.com/ayunis-core/ayunis-core/issues/1159)) ([05c25bf](https://github.com/ayunis-core/ayunis-core/commit/05c25bfeb83b03790156ee1a1ff75c8b9f433c0d))
* **skills:** check the source cap before starting document processing (AYC-566) ([#1161](https://github.com/ayunis-core/ayunis-core/issues/1161)) ([99b2506](https://github.com/ayunis-core/ayunis-core/commit/99b25068db2473d4a406e36a9d3394790c6d49f9))
* **threads:** check the source cap before starting document processing (AYC-566) ([#1160](https://github.com/ayunis-core/ayunis-core/issues/1160)) ([61e61af](https://github.com/ayunis-core/ayunis-core/commit/61e61afd3beacbd23d714fa9acbc094301ac1a6d))
* **threads:** insert only the added source assignment (AYC-551) ([#1158](https://github.com/ayunis-core/ayunis-core/issues/1158)) ([dab4cbe](https://github.com/ayunis-core/ayunis-core/commit/dab4cbe412753de68e3fb36064b91cfbce6849cb))


### Code Refactoring

* **observability:** declare appsignal suppressions in one registry (AYC-563) ([#1162](https://github.com/ayunis-core/ayunis-core/issues/1162)) ([362e4d4](https://github.com/ayunis-core/ayunis-core/commit/362e4d43e81da457941c2f9aaa73df7ab50e7ee1))


### Documentation

* **skills:** document backend file & class naming conventions (AYC-000) ([#1063](https://github.com/ayunis-core/ayunis-core/issues/1063)) ([df8381a](https://github.com/ayunis-core/ayunis-core/commit/df8381a8cf2b9f41c17cdd18f2e77621cef7e0ef))

## [2.18.1](https://github.com/ayunis-core/ayunis-core/compare/v2.18.0...v2.18.1) (2026-07-25)


### Bug Fixes

* **observability:** copy appsignal-hooks.cjs into the production image (AYC-538) ([#1142](https://github.com/ayunis-core/ayunis-core/issues/1142)) ([c405a74](https://github.com/ayunis-core/ayunis-core/commit/c405a7492ad23810c78dcfbdc63d373bddcd9119))
* **observability:** stop reporting handled crawler socket errors as incidents (AYC-538) ([#1138](https://github.com/ayunis-core/ayunis-core/issues/1138)) ([fe4d4ce](https://github.com/ayunis-core/ayunis-core/commit/fe4d4ceb266bddd9bfc476b9e45dac5b67c7d236))
* **retrievers:** map mistral ocr client errors to specific domain errors (AYC-538) ([#1135](https://github.com/ayunis-core/ayunis-core/issues/1135)) ([a4df093](https://github.com/ayunis-core/ayunis-core/commit/a4df0939021505ac2117a3609121af14f6270e1b))
* **retrievers:** run mistral ocr by file id to avoid signed-url races (AYC-538) ([#1136](https://github.com/ayunis-core/ayunis-core/issues/1136)) ([9a0ac7f](https://github.com/ayunis-core/ayunis-core/commit/9a0ac7f168d5b617a69c6c7a94e3b521d739fa84))
* **sources:** reject pdfs over the ocr page cap before processing (AYC-538) ([#1137](https://github.com/ayunis-core/ayunis-core/issues/1137)) ([e5bad13](https://github.com/ayunis-core/ayunis-core/commit/e5bad1381207017c9e77a55adedb4b658b10fe0c))
* **sources:** require a permitted embedding model before document processing (AYC-546) ([#1134](https://github.com/ayunis-core/ayunis-core/issues/1134)) ([433236a](https://github.com/ayunis-core/ayunis-core/commit/433236a80f2fbd2bfa797adcc7c97720ff3510dc))
* **threads:** map duplicate source assignment conflict to 409 (AYC-546) ([#1133](https://github.com/ayunis-core/ayunis-core/issues/1133)) ([2a096c6](https://github.com/ayunis-core/ayunis-core/commit/2a096c69a8f6e5a7fa6ffb3833c21435e2fe2b85))
* **threads:** return 403 when thread creation uses an unpermitted model (AYC-546) ([#1132](https://github.com/ayunis-core/ayunis-core/issues/1132)) ([5d7432e](https://github.com/ayunis-core/ayunis-core/commit/5d7432ed5b1ed30090756e46512c02953bc0b410))

## [2.18.0](https://github.com/ayunis-core/ayunis-core/compare/v2.17.0...v2.18.0) (2026-07-23)


### Features

* **dev:** manage local dev config with infisical (AYC-505) ([#1110](https://github.com/ayunis-core/ayunis-core/issues/1110)) ([8149475](https://github.com/ayunis-core/ayunis-core/commit/8149475d901f9fb1cce44abd8fe22e5935657b96))
* **webhooks:** enrich user.created payload with org name (AYC-445) ([#1130](https://github.com/ayunis-core/ayunis-core/issues/1130)) ([22eb689](https://github.com/ayunis-core/ayunis-core/commit/22eb68966d6822ecace9f58ec446c3b151f7fc64))


### Bug Fixes

* **app:** survive unhandled rejections and close keep-alive races (AYC-491) ([#1093](https://github.com/ayunis-core/ayunis-core/issues/1093)) ([f5add1f](https://github.com/ayunis-core/ayunis-core/commit/f5add1fd53efa33b212743e105ab57f3ce5aac32))
* **chat:** preserve prompt and images when a run fails (AYC-473) ([#1081](https://github.com/ayunis-core/ayunis-core/issues/1081)) ([7737087](https://github.com/ayunis-core/ayunis-core/commit/77370870585d729c26fd714ef23e8cee83e378f4))
* **observability:** report queue job failures only when retries are exhausted (AYC-479) ([#1128](https://github.com/ayunis-core/ayunis-core/issues/1128)) ([c760da8](https://github.com/ayunis-core/ayunis-core/commit/c760da8b179239c11142f9c5c92fe803322d9df7))
* **observability:** stop reporting expected 4xx errors as appsignal incidents (AYC-479) ([#1127](https://github.com/ayunis-core/ayunis-core/issues/1127)) ([cad0c99](https://github.com/ayunis-core/ayunis-core/commit/cad0c999c7809b99f897f1e0514f1d9f9f8c6c52))
* **observability:** treat client stream aborts as expected cancellations (AYC-479) ([#1129](https://github.com/ayunis-core/ayunis-core/issues/1129)) ([9f8603b](https://github.com/ayunis-core/ayunis-core/commit/9f8603b67935fd80f2a4640162f41c80aa318928))
* **runs:** defuse crash vectors in SSE, share events, and cleanup cron (AYC-491) ([#1094](https://github.com/ayunis-core/ayunis-core/issues/1094)) ([85e3216](https://github.com/ayunis-core/ayunis-core/commit/85e3216900f676cac7ff062eb22ba78f7f4d0e93))
* **runs:** unsubscribe buffered stream on early consumer exit (AYC-491) ([#1118](https://github.com/ayunis-core/ayunis-core/issues/1118)) ([b145b32](https://github.com/ayunis-core/ayunis-core/commit/b145b32be6b1dd0c64896cd466ad32532fff077a))
* **shares:** stop share-deleted listener failures crashing the process (AYC-491) ([#1119](https://github.com/ayunis-core/ayunis-core/issues/1119)) ([1ac5238](https://github.com/ayunis-core/ayunis-core/commit/1ac52385a8918ad8dac03c22517bee953671f4ce))


### Performance Improvements

* **rag:** track chunk offsets during splitting instead of searching (AYC-491) ([#1092](https://github.com/ayunis-core/ayunis-core/issues/1092)) ([249f650](https://github.com/ayunis-core/ayunis-core/commit/249f650a0f6f1e5130e743a7e51217041f6a1b1c))


### Code Refactoring

* **sources:** tighten stale processing cleanup task (AYC-491) ([#1117](https://github.com/ayunis-core/ayunis-core/issues/1117)) ([7d57c29](https://github.com/ayunis-core/ayunis-core/commit/7d57c29ba75581d36dcb597b5eaf738f7d7b11be))


### Miscellaneous

* **deps:** upgrade @mistralai/mistralai to v2 (AYC-129) ([#958](https://github.com/ayunis-core/ayunis-core/issues/958)) ([4994d7f](https://github.com/ayunis-core/ayunis-core/commit/4994d7f15d42cee79087dad179d344d9a9479868))

## [2.17.0](https://github.com/ayunis-core/ayunis-core/compare/v2.16.0...v2.17.0) (2026-07-22)


### Features

* **auth:** refuse to boot in production when COOKIE_SECURE is not true (AYC-467) ([#1113](https://github.com/ayunis-core/ayunis-core/issues/1113)) ([11f06f3](https://github.com/ayunis-core/ayunis-core/commit/11f06f35a2046c72c9f09089824580a512ffa83b))
* **observability:** replace sentry with appsignal (AYC-479) ([#1074](https://github.com/ayunis-core/ayunis-core/issues/1074)) ([c4ec0d5](https://github.com/ayunis-core/ayunis-core/commit/c4ec0d5415b631760069db906772ec595446b8c6))


### Bug Fixes

* **chat:** stop phantom image attachment on rich-text paste (AYC-453) ([#1091](https://github.com/ayunis-core/ayunis-core/issues/1091)) ([f1a4579](https://github.com/ayunis-core/ayunis-core/commit/f1a4579c40d799d1950e3f7e6e930c4eb3e8e38b))
* **deps:** upgrade bcrypt to v6 to drop vulnerable tar chain (AYC-000) ([#1120](https://github.com/ayunis-core/ayunis-core/issues/1120)) ([9a7bb1f](https://github.com/ayunis-core/ayunis-core/commit/9a7bb1fa4bf932d659c566e62adc8c6468675a35))
* **orgs:** purge object storage on org deletion (AYC-470) ([#1079](https://github.com/ayunis-core/ayunis-core/issues/1079)) ([9ec47e1](https://github.com/ayunis-core/ayunis-core/commit/9ec47e14f8cad261e0b002907698a5596c245906))
* **storage:** restrict object download to requesting org (AYC-469) ([#1087](https://github.com/ayunis-core/ayunis-core/issues/1087)) ([5e081b8](https://github.com/ayunis-core/ayunis-core/commit/5e081b82d737f197814806933bcfaf861421c56f))
* **threads:** purge thread blobs only after the row delete succeeds (AYC-470) ([#1086](https://github.com/ayunis-core/ayunis-core/issues/1086)) ([950fd13](https://github.com/ayunis-core/ayunis-core/commit/950fd1374542eaa712a388e2dd93e717459eb08d))
* **threads:** scope message image downloads to thread owner (AYC-495) ([#1090](https://github.com/ayunis-core/ayunis-core/issues/1090)) ([d430ea1](https://github.com/ayunis-core/ayunis-core/commit/d430ea1825ab655fb00d1c884019ef1fd650cd83))
* **users:** make user-deletion cleanup loss-safe and cascade-aware (AYC-470) ([#1085](https://github.com/ayunis-core/ayunis-core/issues/1085)) ([117b8fe](https://github.com/ayunis-core/ayunis-core/commit/117b8fe07933d80e97d5568a2a5bf7ec285ea9b1))


### Code Refactoring

* **users:** remove dead validateUser() method [AYC-468] ([#1112](https://github.com/ayunis-core/ayunis-core/issues/1112)) ([cac6588](https://github.com/ayunis-core/ayunis-core/commit/cac6588c4190d297fccd1a7b4d922927d764f8a9))


### Miscellaneous

* **agents:** add shared qa skill (AYC-000) ([#1115](https://github.com/ayunis-core/ayunis-core/issues/1115)) ([5e348bb](https://github.com/ayunis-core/ayunis-core/commit/5e348bb211d5b9f11f206d8b8038c98327ff2fe8))
* **agents:** symlink claude setup for codex compatibility (AYC-000) ([#1097](https://github.com/ayunis-core/ayunis-core/issues/1097)) ([ea63b53](https://github.com/ayunis-core/ayunis-core/commit/ea63b534f900e99543b17f5ba6fada7aeb75ed79))
* **skills:** remove fix-sentry-issues skill (AYC-479) ([#1075](https://github.com/ayunis-core/ayunis-core/issues/1075)) ([e201d56](https://github.com/ayunis-core/ayunis-core/commit/e201d56ffe62c41a3c2acbc0f0dfaad622256c8a))

## [2.16.0](https://github.com/ayunis-core/ayunis-core/compare/v2.15.0...v2.16.0) (2026-07-21)


### Features

* **search:** add Staan as EU alternative to Brave web search (AYC-427) ([#1070](https://github.com/ayunis-core/ayunis-core/issues/1070)) ([e0547e2](https://github.com/ayunis-core/ayunis-core/commit/e0547e2cf08d8e2f78572b266f6eecef904488e7))


### Bug Fixes

* **chat:** keep new-chat gradient backdrop pinned to the bottom (AYC-459) ([#1078](https://github.com/ayunis-core/ayunis-core/issues/1078)) ([c604da2](https://github.com/ayunis-core/ayunis-core/commit/c604da2e44758a2ec470e7da7f4a55adc49ed816))
* **integrations:** remove pre-selected Deutsche Gesetzestexte integration (AYC-484) ([#1080](https://github.com/ayunis-core/ayunis-core/issues/1080)) ([c600ea6](https://github.com/ayunis-core/ayunis-core/commit/c600ea66317ab0100618c74e4d3eb86526a1e9d9))
* **marketplace:** remove terms-of-use confirmation for first-party skills (AYC-465) ([#1098](https://github.com/ayunis-core/ayunis-core/issues/1098)) ([783b9c6](https://github.com/ayunis-core/ayunis-core/commit/783b9c64c9b3c11511bf2c5f750f3389cda30ceb))
* **minio:** tie api to loopback (AYC-466) ([#1076](https://github.com/ayunis-core/ayunis-core/issues/1076)) ([7508f7c](https://github.com/ayunis-core/ayunis-core/commit/7508f7c3448cfd63ebf89aca26cd33e9e7dfd0ea))
* **rag:** prevent recursive splitter from emitting oversized chunks (AYC-000) ([#1088](https://github.com/ayunis-core/ayunis-core/issues/1088)) ([477e903](https://github.com/ayunis-core/ayunis-core/commit/477e9032356d1320ec26242bae921cb87b546a47))
* **runs:** keep free open-source models usable after credit budget is exhausted (AYC-474) ([#1077](https://github.com/ayunis-core/ayunis-core/issues/1077)) ([7615539](https://github.com/ayunis-core/ayunis-core/commit/7615539a53b4421e402a3fc3d6aa0c708c9bdf69))


### Code Refactoring

* **imports:** normalize deep relative imports to src-absolute paths (AYC-000) ([#1071](https://github.com/ayunis-core/ayunis-core/issues/1071)) ([023a09e](https://github.com/ayunis-core/ayunis-core/commit/023a09e3acd3d136039d864a4be072eab8ef4371))
* **models:** rename PermittedModelQueryService to PermittedModelFinder (AYC-325) ([#1062](https://github.com/ayunis-core/ayunis-core/issues/1062)) ([857634c](https://github.com/ayunis-core/ayunis-core/commit/857634c48d4bd99ec715c95de0ab6740a3fdfe3d))


### Miscellaneous

* **rag:** remove unused line splitter (AYC-000) ([#1099](https://github.com/ayunis-core/ayunis-core/issues/1099)) ([2dc8022](https://github.com/ayunis-core/ayunis-core/commit/2dc8022a5e21da1a065297b12660905258315ad2))
* **skills:** update skills (AYC-000) ([#1073](https://github.com/ayunis-core/ayunis-core/issues/1073)) ([9f27046](https://github.com/ayunis-core/ayunis-core/commit/9f270467a22008fa3c6186cfe0a0dbc94ebd7dfb))

## [2.15.0](https://github.com/ayunis-core/ayunis-core/compare/v2.14.0...v2.15.0) (2026-07-20)


### Features

* **academy:** certificate archive in user settings (AYC-247) ([#1039](https://github.com/ayunis-core/ayunis-core/issues/1039)) ([aaff506](https://github.com/ayunis-core/ayunis-core/commit/aaff506e056cff788e707cf9a5242568dcf870a1))
* **academy:** download ki-fuehrerschein certificate after completing the academy (AYC-246) ([#1038](https://github.com/ayunis-core/ayunis-core/issues/1038)) ([f930dfd](https://github.com/ayunis-core/ayunis-core/commit/f930dfd826e5bc5d8caa7ae66a66a924068c56f2))
* **auth:** add server-side sessions with refresh rotation and revocation (AYC-452) ([#1047](https://github.com/ayunis-core/ayunis-core/issues/1047)) ([2beb676](https://github.com/ayunis-core/ayunis-core/commit/2beb6760ef514c43f16485ff988c2d5ab7da514a))
* **models:** make image-generation models team-restrictable (AYC-325) ([9e355af](https://github.com/ayunis-core/ayunis-core/commit/9e355afcb9bc4eeb365f69aad8ffb7c3f607b49c))
* **models:** make image-generation models team-restrictable (AYC-325) ([2523935](https://github.com/ayunis-core/ayunis-core/commit/2523935b3e98e48f77a0ff19fee17954ab809719))
* **transcriptions:** make mistral transcription model configurable (AYC-000) ([#955](https://github.com/ayunis-core/ayunis-core/issues/955)) ([6445961](https://github.com/ayunis-core/ayunis-core/commit/644596144715600575ff051c37f956a83ffc57db))
* **users:** cascade user deletion to all dependent data (AYC-382) ([#929](https://github.com/ayunis-core/ayunis-core/issues/929)) ([295ba27](https://github.com/ayunis-core/ayunis-core/commit/295ba2768fab2bdd893b0ab1b8255fbc9e6da660))


### Bug Fixes

* **auth:** discriminate JWT types and stop forged-cookie session minting (AYC-451) ([#1045](https://github.com/ayunis-core/ayunis-core/issues/1045)) ([069834e](https://github.com/ayunis-core/ayunis-core/commit/069834ef152149566a89acc23b7d8a9c7115c25b))
* **auth:** make password reset tokens single-use and hashed at rest (AYC-350) ([#1046](https://github.com/ayunis-core/ayunis-core/issues/1046)) ([8a8b9da](https://github.com/ayunis-core/ayunis-core/commit/8a8b9da56cc94bd8877ce4703797cd4159d8a741))
* **dev:** export infra secrets before compose in down, status, and logs (AYC-000) ([#1023](https://github.com/ayunis-core/ayunis-core/issues/1023)) ([f33f18e](https://github.com/ayunis-core/ayunis-core/commit/f33f18e386ccab6918cb4f8525f6ed004de29a00))
* **models:** bound all llm, embeddings and file-api clients with explicit timeouts (AYC-422) ([#1004](https://github.com/ayunis-core/ayunis-core/issues/1004)) ([bad851a](https://github.com/ayunis-core/ayunis-core/commit/bad851a1e6ce4345e852f0b0dbcddaaef3e7fe7d))
* **models:** cascade team-scoped image permits on org model delete (AYC-325) ([342680f](https://github.com/ayunis-core/ayunis-core/commit/342680fea4e6bcd0837a5b3d5523373370af44c6))
* **models:** surface load error on team image-generation models (AYC-325) ([1ad689d](https://github.com/ayunis-core/ayunis-core/commit/1ad689d5394134c8f3f6400b7f2c8c9a84c10e58))
* **skills:** install marketplace ai description as skill trigger (AYC-456) ([#1048](https://github.com/ayunis-core/ayunis-core/issues/1048)) ([cc9f356](https://github.com/ayunis-core/ayunis-core/commit/cc9f3565a28e80c0ab17da0c48d37a01b4ef8289))


### Code Refactoring

* **academy:** split academy page into per-route slices (AYC-000) ([#1057](https://github.com/ayunis-core/ayunis-core/issues/1057)) ([23cd831](https://github.com/ayunis-core/ayunis-core/commit/23cd83112681ec313b8678605ba5803fee3f41db))
* **backend:** split oversized mcp-create and brave-search methods (AYC-000) ([#1035](https://github.com/ayunis-core/ayunis-core/issues/1035)) ([5225b8f](https://github.com/ayunis-core/ayunis-core/commit/5225b8fba9988620c4e4c18df6a8a3303a797c1b))
* **common:** move rate limiting from iam authorization to the shared kernel (AYC-000) ([#1060](https://github.com/ayunis-core/ayunis-core/issues/1060)) ([5aa4068](https://github.com/ayunis-core/ayunis-core/commit/5aa4068de1c98a05926797698e373a9ec7a71536))
* **models:** move single-per-org invariant to application layer (AYC-325) ([778aa46](https://github.com/ayunis-core/ayunis-core/commit/778aa460ea6733d3210cf28995df40308b492183))


### Documentation

* **architecture:** add SVG of architecture and run workflow (AYC-000) ([#953](https://github.com/ayunis-core/ayunis-core/issues/953)) ([c17f85f](https://github.com/ayunis-core/ayunis-core/commit/c17f85f25c4772208cbea78ba3d468028505f0d3))
* **skills:** sync skill updates from agentfiles store (AYC-000) ([#1058](https://github.com/ayunis-core/ayunis-core/issues/1058)) ([7d7d2db](https://github.com/ayunis-core/ayunis-core/commit/7d7d2db86175708ce5f12eb68b7e3c79ea8e7874))


### Miscellaneous

* **ci:** add sirolad and pavellnk to codeowners (AYC-000) ([c6d27b7](https://github.com/ayunis-core/ayunis-core/commit/c6d27b7faa9c8d273f56b27a6024eff05cd20544))
* **ci:** add sirolad and pavellnk to codeowners (AYC-000) ([#1032](https://github.com/ayunis-core/ayunis-core/issues/1032)) ([3822670](https://github.com/ayunis-core/ayunis-core/commit/3822670d17a7c51f50e55c6f433f975da08f024c))
* **deps:** ignore node major bumps in docker updates (AYC-423) ([#1024](https://github.com/ayunis-core/ayunis-core/issues/1024)) ([63794f7](https://github.com/ayunis-core/ayunis-core/commit/63794f73d784ed98f8736d5339e4b1fa737e1de3))
* **deps:** upgrade workspace to typescript 6 (AYC-450) ([#1034](https://github.com/ayunis-core/ayunis-core/issues/1034)) ([e51b367](https://github.com/ayunis-core/ayunis-core/commit/e51b3675f3830ad6f82e6df4bc899d9a14dc1737))
* **lint:** apply prettier backlog fixes across backend (AYC-000) ([#1036](https://github.com/ayunis-core/ayunis-core/issues/1036)) ([483b2cf](https://github.com/ayunis-core/ayunis-core/commit/483b2cfa3751643e37e014006686fff7b0bf7aef))
* **lint:** exempt tanstack route files from react-refresh purity rule (AYC-000) ([#1056](https://github.com/ayunis-core/ayunis-core/issues/1056)) ([ff9943f](https://github.com/ayunis-core/ayunis-core/commit/ff9943fd1e03d92c1bfb29c4336134f44e1801a7))


### CI/CD

* split schema drift check into DB and API jobs (AYC-173) ([#1040](https://github.com/ayunis-core/ayunis-core/issues/1040)) ([0359205](https://github.com/ayunis-core/ayunis-core/commit/035920505f6c5cd3ca5a31e4059a87b67ebef177))

## [2.14.0](https://github.com/ayunis-core/ayunis-core/compare/v2.13.0...v2.14.0) (2026-07-13)


### Features

* **academy:** add learner quiz-taking flow (AYC-245) ([#927](https://github.com/ayunis-core/ayunis-core/issues/927)) ([e3941e6](https://github.com/ayunis-core/ayunis-core/commit/e3941e67debe1debd1aad58a0ce388da6eecca33))
* **academy:** add per-chapter quiz question pool (AYC-244) ([#911](https://github.com/ayunis-core/ayunis-core/issues/911)) ([1f26c53](https://github.com/ayunis-core/ayunis-core/commit/1f26c5351af1a8947f85d9a096f2f59bb04f1243))
* **academy:** let super admins set the quiz pass threshold (AYC-245) ([#928](https://github.com/ayunis-core/ayunis-core/issues/928)) ([648dce8](https://github.com/ayunis-core/ayunis-core/commit/648dce8f6437d8a27373bb4a36b43b467359b509))
* **academy:** make module video full width (AYC-327) ([#910](https://github.com/ayunis-core/ayunis-core/issues/910)) ([60a1c23](https://github.com/ayunis-core/ayunis-core/commit/60a1c237bf84dcd2cb8315999850711f9a4faf54))
* **academy:** rename lessons to modules across the stack (AYC-328) ([#909](https://github.com/ayunis-core/ayunis-core/issues/909)) ([6a17386](https://github.com/ayunis-core/ayunis-core/commit/6a173868baed993a7ad9ccc7595078bb33fcad19))
* **mfa:** add account settings 2fa card and admin org toggle with user reset (AYC-62) ([#943](https://github.com/ayunis-core/ayunis-core/issues/943)) ([2f81d23](https://github.com/ayunis-core/ayunis-core/commit/2f81d23bb27b17d24c02bfbff1e30e3c8b457cf6))
* **teams:** add multiple members to a team at once (AYC-287) ([#1007](https://github.com/ayunis-core/ayunis-core/issues/1007)) ([d44a450](https://github.com/ayunis-core/ayunis-core/commit/d44a4504ce7747a8c4bdb9d10a82c7104876b54e))
* **ui:** port new-chat settle and loading orb animations from redesign (AYC-94) ([#1005](https://github.com/ayunis-core/ayunis-core/issues/1005)) ([b5a8d88](https://github.com/ayunis-core/ayunis-core/commit/b5a8d8885214cfbdee0f357695bf80dec38baf3f))


### Bug Fixes

* **artifacts:** pin letterhead PDF page size to A4 (AYC-411) ([#982](https://github.com/ayunis-core/ayunis-core/issues/982)) ([db8db4f](https://github.com/ayunis-core/ayunis-core/commit/db8db4f14db31b362a54004f215d8cfb27dcd146))
* **chat:** stop chat input mount flicker and inline loading orb at text start (AYC-94) ([#1022](https://github.com/ayunis-core/ayunis-core/issues/1022)) ([aac3a4b](https://github.com/ayunis-core/ayunis-core/commit/aac3a4bcf165aa801ff5ba8ce43ceab67909d033))
* **inference:** convert draft-04 bounds and wire names for mistral (AYC-412) ([#997](https://github.com/ayunis-core/ayunis-core/issues/997)) ([e5f42bf](https://github.com/ayunis-core/ayunis-core/commit/e5f42bf48686bbae148bd5d6b260a8775f38f045))
* **inference:** normalize tool schemas and wire names for anthropic (AYC-412) ([#995](https://github.com/ayunis-core/ayunis-core/issues/995)) ([e7f5e78](https://github.com/ayunis-core/ayunis-core/commit/e7f5e78fbdac84f3f094c17543dd93f1badb7dd2))
* **inference:** normalize tool schemas and wire names for openai (AYC-412) ([#996](https://github.com/ayunis-core/ayunis-core/issues/996)) ([7faf410](https://github.com/ayunis-core/ayunis-core/commit/7faf410feb577b851f65adc6827ea1d889598492))
* **inference:** normalize tool schemas to gemini subset and wire names (AYC-412) ([#998](https://github.com/ayunis-core/ayunis-core/issues/998)) ([cb4764d](https://github.com/ayunis-core/ayunis-core/commit/cb4764dff25dbf444f71df9dae909da1b40ba27c))
* **inference:** translate tool wire names for ollama (AYC-412) ([#999](https://github.com/ayunis-core/ayunis-core/issues/999)) ([56f5c5f](https://github.com/ayunis-core/ayunis-core/commit/56f5c5f0b8c0c3fdd879972d2fd03e012d68a048))
* **mcp:** tolerate uncompilable schemas and duplicate tool names (AYC-412) ([#994](https://github.com/ayunis-core/ayunis-core/issues/994)) ([11329dd](https://github.com/ayunis-core/ayunis-core/commit/11329dd9ef1d3b882983d2027c77761fe4d92edc))
* **new-chat:** show explanatory help link when no skills are pinned (AYC-429) ([#1006](https://github.com/ayunis-core/ayunis-core/issues/1006)) ([c47f09c](https://github.com/ayunis-core/ayunis-core/commit/c47f09c37eccd8e32b5a9a91b70a7eb4fcb09b81))
* **onboarding:** keep first-step spotlight clear of frosted header and alert banner (AYC-417) ([#987](https://github.com/ayunis-core/ayunis-core/issues/987)) ([25e3326](https://github.com/ayunis-core/ayunis-core/commit/25e3326caed2f31f4b35a354b0d53d86fbb3c22e))
* **orgs:** cascade-delete conversation, KB and MCP data on org deletion (AYC-383) ([#921](https://github.com/ayunis-core/ayunis-core/issues/921)) ([9cd62ab](https://github.com/ayunis-core/ayunis-core/commit/9cd62abd7be799312e001473d4f03267434588f2))
* **security:** eliminate insecure default credentials for MinIO and Redis (AYC-388) ([#984](https://github.com/ayunis-core/ayunis-core/issues/984)) ([6d1e6bd](https://github.com/ayunis-core/ayunis-core/commit/6d1e6bd62f8407298b307d79f6aba84b7c6785e4))
* **sentry:** skip backend sentry init in development (AYC-000) ([#1002](https://github.com/ayunis-core/ayunis-core/issues/1002)) ([57a4a2d](https://github.com/ayunis-core/ayunis-core/commit/57a4a2d378b9924516ac5a92b33b2e932ff8fe48))
* **teams:** fix add-member dialog rendering and bulk-add error handling (AYC-438) ([#1021](https://github.com/ayunis-core/ayunis-core/issues/1021)) ([fe6ad50](https://github.com/ayunis-core/ayunis-core/commit/fe6ad5082f62f1aa6d70ff85a119adf3b4158705))


### Code Refactoring

* **models:** document PromiseUseCase in common summary (AYC-000) ([#1009](https://github.com/ayunis-core/ayunis-core/issues/1009)) ([ef72852](https://github.com/ayunis-core/ayunis-core/commit/ef728526c355e6fb24225f0b57ea98416c60702d))


### Miscellaneous

* **deps-backend:** bump @types/mjml-core from 4.15.2 to 5.0.0 in /ayunis-core-backend ([bbeeec5](https://github.com/ayunis-core/ayunis-core/commit/bbeeec5f69de8a7ef3d60ed84102209da0d5a14a))
* **deps-backend:** bump @types/mjml-core in /ayunis-core-backend ([35d10d5](https://github.com/ayunis-core/ayunis-core/commit/35d10d554a9f732e3a27e8385ff921a89b0e7f5b))
* **deps:** bump jsdom from 26.1.0 to 29.1.1 ([7961e2d](https://github.com/ayunis-core/ayunis-core/commit/7961e2d5ccf936c4167048ec2ab28da8d71b29e4))
* **deps:** bump jsdom from 26.1.0 to 29.1.1 ([2a680f0](https://github.com/ayunis-core/ayunis-core/commit/2a680f0594db2e0cac910ec0fad1385e421057a8))
* **seed:** add direct anthropic language model to minimal fixture (AYC-412) ([#1000](https://github.com/ayunis-core/ayunis-core/issues/1000)) ([3105ea6](https://github.com/ayunis-core/ayunis-core/commit/3105ea65b88b87a306e0e095f671b264bd36babd))


### CI/CD

* **mfa:** add mfa encryption key to schema drift workflow env (AYC-62) ([#1008](https://github.com/ayunis-core/ayunis-core/issues/1008)) ([bf04da2](https://github.com/ayunis-core/ayunis-core/commit/bf04da24b3f54ff6fbb4663ef90f60a40cb7f1c2))

## [2.13.0](https://github.com/ayunis-core/ayunis-core/compare/v2.12.0...v2.13.0) (2026-07-09)


### Features

* **getting-started:** onboarding page + react-joyride tour (AYC-000) ([#853](https://github.com/ayunis-core/ayunis-core/issues/853)) ([9d99c26](https://github.com/ayunis-core/ayunis-core/commit/9d99c2600b519f19d48cc83a02904662944efd8d))
* **models:** assign anonymous mode per team model override (AYC-2) ([#979](https://github.com/ayunis-core/ayunis-core/issues/979)) ([b940419](https://github.com/ayunis-core/ayunis-core/commit/b9404190450d4ebc37ccb13af5bfcf0a47b0b5a3))
* **onboarding:** allow dismissing getting-started from sidebar with confirmation (AYC-000) ([#969](https://github.com/ayunis-core/ayunis-core/issues/969)) ([112da42](https://github.com/ayunis-core/ayunis-core/commit/112da424b5ffdc3c5a67047a5ef51e89fe8fde76))
* **onboarding:** explain locked steps with a prerequisite tooltip (AYC-000) ([#970](https://github.com/ayunis-core/ayunis-core/issues/970)) ([14e16f6](https://github.com/ayunis-core/ayunis-core/commit/14e16f697cba48cde1fac5be553e5d616278184e))
* **rag:** parse PDF links via web fetch and crawling (AYC-266) ([def2a5c](https://github.com/ayunis-core/ayunis-core/commit/def2a5c6fe8625f1a593dbaf701ce53f5f0a516c))


### Bug Fixes

* **app-alert:** round top corners and frost banner background (AYC-362) ([#951](https://github.com/ayunis-core/ayunis-core/issues/951)) ([d5d48de](https://github.com/ayunis-core/ayunis-core/commit/d5d48deb64d9b0f19c2358cb0d644a0df02fb628))
* **authorization:** stop logging no-trial denials as errors in SubscriptionGuard (AYC-153) ([#936](https://github.com/ayunis-core/ayunis-core/issues/936)) ([9c9aa90](https://github.com/ayunis-core/ayunis-core/commit/9c9aa909e09df9f9626e72e5be711b626c591772))
* **chat:** tell users to contact admin when credit limit reached (AYC-402) ([#957](https://github.com/ayunis-core/ayunis-core/issues/957)) ([e831c60](https://github.com/ayunis-core/ayunis-core/commit/e831c603f58007d185859119c0665f164f639521))
* **deploy:** pin runtime to node:24.16.0-alpine to bisect connection stalls (AYC-423) ([#1001](https://github.com/ayunis-core/ayunis-core/issues/1001)) ([6ce1063](https://github.com/ayunis-core/ayunis-core/commit/6ce10635000595a00c155effe98cbeb0eebc2008))
* **invites:** raise invite creation rate limit for org onboarding (AYC-409) ([#966](https://github.com/ayunis-core/ayunis-core/issues/966)) ([a2cb3a7](https://github.com/ayunis-core/ayunis-core/commit/a2cb3a72a32b04f938f3ea4a47447fe2208ee930))
* **models:** default bedrock region to eu-central-1, lower default max_tokens to 16384 (AYC-000) ([#980](https://github.com/ayunis-core/ayunis-core/issues/980)) ([26f847d](https://github.com/ayunis-core/ayunis-core/commit/26f847de905eae2cd6f140b278ff274485667053))
* **url-retriever:** detect PDFs via requested URL and decode encoded paths (AYC-266) ([2976bb9](https://github.com/ayunis-core/ayunis-core/commit/2976bb924d2618717ce60c2c0ca5b002d1d2237d))
* **url-retriever:** drop Content-Length preflight, cap while streaming (AYC-266) ([46c7994](https://github.com/ayunis-core/ayunis-core/commit/46c7994769f578b82adad86f3f1ec5e5ad0752c0))
* **url-retriever:** enforce size cap before buffering and register url config namespace (AYC-266) ([95e0173](https://github.com/ayunis-core/ayunis-core/commit/95e01734853e86c18d8acca3b7b8dccebf948572))
* **url-retriever:** harden fetch path against DoS and edge cases (AYC-266) ([d2a9e2a](https://github.com/ayunis-core/ayunis-core/commit/d2a9e2a39cb6f210581a7a9241aeb0c1d8de54a2))
* **url-retriever:** redact URL secrets from crawl skip logs (AYC-266) ([50f6d14](https://github.com/ayunis-core/ayunis-core/commit/50f6d143ad6ab35b9e998479c7a8ee938a36ee15))
* **url-retriever:** release redirect body when the gate denies a hop (AYC-266) ([7db2e47](https://github.com/ayunis-core/ayunis-core/commit/7db2e4750b038b0b624b5c81bb24ad16268de70b))
* **usage:** bill prompt-cache tokens as input tokens (AYC-000) ([#983](https://github.com/ayunis-core/ayunis-core/issues/983)) ([aa13051](https://github.com/ayunis-core/ayunis-core/commit/aa130515dc79dedb653e1de0ee4f3277304c6343))


### Performance Improvements

* **models:** enable anthropic prompt caching for direct api and bedrock (AYC-000) ([#981](https://github.com/ayunis-core/ayunis-core/issues/981)) ([0843b6a](https://github.com/ayunis-core/ayunis-core/commit/0843b6a3e06e1e6ffd9c7456e6f93317fbca6a18))


### Code Refactoring

* **onboarding:** consolidate tour and progress into a single onboarding widget (AYC-000) ([#967](https://github.com/ayunis-core/ayunis-core/issues/967)) ([46f9e8b](https://github.com/ayunis-core/ayunis-core/commit/46f9e8bb03a0c595d992ae2436773645a80d96c5))
* **onboarding:** make getting-started a regular page without animated background (AYC-000) ([#968](https://github.com/ayunis-core/ayunis-core/issues/968)) ([756a709](https://github.com/ayunis-core/ayunis-core/commit/756a709a38365b5ec0fec818de41df2239e5e704))
* **url-retriever:** read fetch limits from config, drop dead fallbacks (AYC-266) ([d99d44d](https://github.com/ayunis-core/ayunis-core/commit/d99d44d04cb907f2da7e9d8573e1cde9b108f202))


### Documentation

* **config:** document url namespace in config SUMMARY (AYC-266) ([7994336](https://github.com/ayunis-core/ayunis-core/commit/7994336788bd65ee9c5842b2152bafae1abf611e))
* **frontend-skill:** forbid hand-editing shared shadcn UI (AYC-000) ([#954](https://github.com/ayunis-core/ayunis-core/issues/954)) ([390134b](https://github.com/ayunis-core/ayunis-core/commit/390134b1e38d413fc65c4c75dd8a83081cffe08f))
* **skills:** drop browser-verify skill and sync skill updates (AYC-000) ([#986](https://github.com/ayunis-core/ayunis-core/issues/986)) ([3f58398](https://github.com/ayunis-core/ayunis-core/commit/3f5839813493cef4b00dd7460bdd24a0f23e8c7c))


### Tests

* **credit-limits:** extract shared spec fixtures and mock factory (AYC-167) ([bd5adfe](https://github.com/ayunis-core/ayunis-core/commit/bd5adfe1acad2bc53805d15940afbac98b53131e))
* **credit-limits:** extract shared spec fixtures and mock factory (AYC-167) ([#903](https://github.com/ayunis-core/ayunis-core/issues/903)) ([22cb488](https://github.com/ayunis-core/ayunis-core/commit/22cb488a59224c8e95f1852f01b438111396100d))


### Miscellaneous

* **deps-anonymize:** bump fastapi from 0.138.1 to 0.139.0 in /ayunis-core-anonymize ([b6ea082](https://github.com/ayunis-core/ayunis-core/commit/b6ea0829c6acad24642146a4b0f439be0c1b463c))
* **deps-anonymize:** bump fastapi in /ayunis-core-anonymize ([4a03865](https://github.com/ayunis-core/ayunis-core/commit/4a038651ed51d39cdd4e678be76454930dc12411))
* **deps:** bump eslint from 9.39.4 to 10.6.0 ([767f276](https://github.com/ayunis-core/ayunis-core/commit/767f276b54f3cb4659d437bf6001e1054863be22))
* **deps:** bump eslint from 9.39.4 to 10.6.0 ([081a4bf](https://github.com/ayunis-core/ayunis-core/commit/081a4bf0b0c293b22ba06c2e8147b237d1bbc092))
* **deps:** bump the root-dependencies group with 67 updates ([849f960](https://github.com/ayunis-core/ayunis-core/commit/849f960fe4859e99588ca598ac32626a92e2279d))
* **deps:** bump the root-dependencies group with 67 updates ([d505067](https://github.com/ayunis-core/ayunis-core/commit/d50506767299799ba823e3732b7d1da0e0f02abc))
* **deps:** reformat for prettier 3.9 to fix lint (AYC-000) ([6db935a](https://github.com/ayunis-core/ayunis-core/commit/6db935a3c4cb648cf5909688658ffd9539f8f458))
* **provider-ollama:** stop tracking generated dist files (AYC-000) ([#985](https://github.com/ayunis-core/ayunis-core/issues/985)) ([43cf3e3](https://github.com/ayunis-core/ayunis-core/commit/43cf3e3767a922c857180dab8928e6a351ae2563))
* **tooling:** use pnpm in worktree setup hooks (AYC-000) ([#952](https://github.com/ayunis-core/ayunis-core/issues/952)) ([2a92d63](https://github.com/ayunis-core/ayunis-core/commit/2a92d634cfcac94a00295311f73b11e730a87656))

## [2.12.0](https://github.com/ayunis-core/ayunis-core/compare/v2.11.0...v2.12.0) (2026-07-03)


### Features

* **credit-limits:** add per-user and per-team monthly credit limits (AYC-167) ([#863](https://github.com/ayunis-core/ayunis-core/issues/863)) ([7d1ea4c](https://github.com/ayunis-core/ayunis-core/commit/7d1ea4cb9a5811d1a5ef1f7efc414953b12c4147))
* **openai-compat:** support /v1/models list and retrieve endpoints (AYC-392) ([#935](https://github.com/ayunis-core/ayunis-core/issues/935)) ([974cc73](https://github.com/ayunis-core/ayunis-core/commit/974cc73a0ccd6aa4cbe69d0b4b9129ec218b45c2))


### Bug Fixes

* **openai-compat:** keep domain error codes on non-openai routes (AYC-366) ([#933](https://github.com/ayunis-core/ayunis-core/issues/933)) ([e408d8e](https://github.com/ayunis-core/ayunis-core/commit/e408d8e08dad32a646e83cb09c10db048f19c15c))


### Code Refactoring

* **auth:** centralize JwtModule registration (AYC-390) ([#930](https://github.com/ayunis-core/ayunis-core/issues/930)) ([2f95f7a](https://github.com/ayunis-core/ayunis-core/commit/2f95f7ae46edc570f023672d054334294530be01))


### Miscellaneous

* **deps:** bump knip from 5.88.1 to 6.23.0 ([#743](https://github.com/ayunis-core/ayunis-core/issues/743)) ([3c43709](https://github.com/ayunis-core/ayunis-core/commit/3c437093b5816d24d5c56feb0295a408635059f7))
* **deps:** bump vitest from 3.2.6 to 4.1.9 ([#736](https://github.com/ayunis-core/ayunis-core/issues/736)) ([f02eacb](https://github.com/ayunis-core/ayunis-core/commit/f02eacb389818294348e56ed43c6d6e025ff0130))
* **seed:** add demo seed with users, teams and usage (AYC-167) ([#864](https://github.com/ayunis-core/ayunis-core/issues/864)) ([f60c5f6](https://github.com/ayunis-core/ayunis-core/commit/f60c5f68943b7001024afa4e8204b072981cfe06))

## [2.11.0](https://github.com/ayunis-core/ayunis-core/compare/v2.10.0...v2.11.0) (2026-07-01)


### Features

* **auth:** add rate limiting to register endpoint (AYC-376) ([#915](https://github.com/ayunis-core/ayunis-core/issues/915)) ([938c6d6](https://github.com/ayunis-core/ayunis-core/commit/938c6d62c836094ca1a62716837cf598711095d3))
* **iam:** log 403 denials for role and ip allowlist (AYC-369) ([#916](https://github.com/ayunis-core/ayunis-core/issues/916)) ([21067d9](https://github.com/ayunis-core/ayunis-core/commit/21067d945f3e4bec24b210fb892fb00eba74b8c3))


### Bug Fixes

* **app-alert:** vertically align icon with text in alert banner (AYC-362) ([#908](https://github.com/ayunis-core/ayunis-core/issues/908)) ([52477cc](https://github.com/ayunis-core/ayunis-core/commit/52477ccc249d1c25301cb68f1cc1985fdddffcc5))
* **auth:** remove insecure JWT and cookie secret fallbacks (AYC-386) ([#919](https://github.com/ayunis-core/ayunis-core/issues/919)) ([d367e2a](https://github.com/ayunis-core/ayunis-core/commit/d367e2acd9a3a0e00df331107813f530ee2df61a))
* **iam:** remove sensitive data from logs (AYC-371) ([#917](https://github.com/ayunis-core/ayunis-core/issues/917)) ([f30d02d](https://github.com/ayunis-core/ayunis-core/commit/f30d02d523095748f8ae8bff259a165ca570d5d5))
* **invites:** clarify private email restriction in invite error (AYC-366) ([#913](https://github.com/ayunis-core/ayunis-core/issues/913)) ([48d54f5](https://github.com/ayunis-core/ayunis-core/commit/48d54f542611fea0b5f175e5601acbb21ebe1ed8))
* **layout:** prevent new-chat backdrop from clipping below viewport (AYC-000) ([#906](https://github.com/ayunis-core/ayunis-core/issues/906)) ([bfdda70](https://github.com/ayunis-core/ayunis-core/commit/bfdda709959473c5cb1de0900f7e8130e97e2719))
* **sources:** use papaparse for RFC-4180 compliant CSV parsing (AYC-365) ([#912](https://github.com/ayunis-core/ayunis-core/issues/912)) ([839dd5d](https://github.com/ayunis-core/ayunis-core/commit/839dd5db38ae1a6b8ac4797e71118449f1929401))
* **users:** check orgId when updating user roles (AYC-378) ([#918](https://github.com/ayunis-core/ayunis-core/issues/918)) ([806dd55](https://github.com/ayunis-core/ayunis-core/commit/806dd55bea74fcfb02fc7529ff5b43a61aa1d274))

## [2.10.0](https://github.com/ayunis-core/ayunis-core/compare/v2.9.0...v2.10.0) (2026-06-30)


### Features

* **platform-config:** add persistent app-wide alert banner for super admins (AYC-342) ([d120437](https://github.com/ayunis-core/ayunis-core/commit/d1204375381b4ac55291263a1201ea124f08a88e))
* **platform-config:** add persistent app-wide alert banner for super admins (AYC-342) ([b2923bd](https://github.com/ayunis-core/ayunis-core/commit/b2923bdce71791be3d29ba0bcc0dd2bf8fcb972f))
* **subscriptions:** super-admin change subscription type via cancel/delete + recreate (AYC-354) ([#902](https://github.com/ayunis-core/ayunis-core/issues/902)) ([ff9e6a4](https://github.com/ayunis-core/ayunis-core/commit/ff9e6a4b0b80e5a2b485202b612a1d817a85ed19))
* **ui:** refine chat UX with frosted header, brand accents, and layout polish (AYC-000) ([#756](https://github.com/ayunis-core/ayunis-core/issues/756)) ([cefdcb4](https://github.com/ayunis-core/ayunis-core/commit/cefdcb4045808bfd16f9c8f4eeefa1fd4ed9d44c))


### Bug Fixes

* **subscriptions:** coerce seat/credit inputs to numbers in change flow (AYC-354) ([#905](https://github.com/ayunis-core/ayunis-core/issues/905)) ([b2c9b42](https://github.com/ayunis-core/ayunis-core/commit/b2c9b42a9b598c68f49076757fdf02917122e607))


### Miscellaneous

* **deps-anonymize:** bump fastapi from 0.138.0 to 0.138.1 in /ayunis-core-anonymize ([75af656](https://github.com/ayunis-core/ayunis-core/commit/75af656652c97c5219a868f148f1c094f421801a))
* **deps-anonymize:** bump fastapi in /ayunis-core-anonymize ([a0f9138](https://github.com/ayunis-core/ayunis-core/commit/a0f913816f8c0d4ff83b16ea199f8baf68fda9a5))

## [2.9.0](https://github.com/ayunis-core/ayunis-core/compare/v2.8.0...v2.9.0) (2026-06-26)


### Features

* **admin-settings:** group sidebar links into labeled sections (AYC-000) ([#894](https://github.com/ayunis-core/ayunis-core/issues/894)) ([aa2e5b0](https://github.com/ayunis-core/ayunis-core/commit/aa2e5b09c2c4ce4036f21898ee414bb583bb082a))
* **admin:** add admin user CSV export AYC-333 ([#888](https://github.com/ayunis-core/ayunis-core/issues/888)) ([1a29c8d](https://github.com/ayunis-core/ayunis-core/commit/1a29c8df33c9f5681de85d4cbb91fb258269e4ac))
* **chat-settings:** add org internet access toggle (AYC-340) ([#890](https://github.com/ayunis-core/ayunis-core/issues/890)) ([69690c0](https://github.com/ayunis-core/ayunis-core/commit/69690c04ed705a7331a14a25a271f1bf101a3d82))


### Bug Fixes

* **chat-input:** keep attachments in a scrollable area (AYC-339) ([#889](https://github.com/ayunis-core/ayunis-core/issues/889)) ([b03fbb8](https://github.com/ayunis-core/ayunis-core/commit/b03fbb8ddcb9757dcc42760abe95e22bd2fc380d))
* **models:** generated images use prompt-fit aspect ratio + add download (AYC-293) ([#891](https://github.com/ayunis-core/ayunis-core/issues/891)) ([fa8742f](https://github.com/ayunis-core/ayunis-core/commit/fa8742fc141a86d77e509cd6e9969c615e4cefed))

## [2.8.0](https://github.com/ayunis-core/ayunis-core/compare/v2.7.0...v2.8.0) (2026-06-24)


### Features

* **anonymization:** clarify exception copy and add per-category examples (AYC-275) ([#852](https://github.com/ayunis-core/ayunis-core/issues/852)) ([1a36032](https://github.com/ayunis-core/ayunis-core/commit/1a360320773bd024355b6cf8964f6e81cd13b1a0))
* **auth:** redesign login showcase with rotating use cases (AYC-121) ([#865](https://github.com/ayunis-core/ayunis-core/issues/865)) ([7a34fa1](https://github.com/ayunis-core/ayunis-core/commit/7a34fa1b5e30b3a6bcd76dc10c651fcabc918cc0))
* **knowledge-bases:** show created date for sources (AYC-300) ([#848](https://github.com/ayunis-core/ayunis-core/issues/848)) ([faef5b9](https://github.com/ayunis-core/ayunis-core/commit/faef5b906f0a1e583031063e1d863fe3182a1e6b))
* **retention:** admin UI for data-retention policy (AYC-66) ([#842](https://github.com/ayunis-core/ayunis-core/issues/842)) ([5c30b8b](https://github.com/ayunis-core/ayunis-core/commit/5c30b8b24a7f81b6f2136e510db9c06624319009))
* **runs:** verify time-sensitive facts externally (AYC-305) ([#845](https://github.com/ayunis-core/ayunis-core/issues/845)) ([5def7fc](https://github.com/ayunis-core/ayunis-core/commit/5def7fc8e8b91fae195d2cdbd0c1e52975c411df))
* **webhooks:** add email to user.deleted payload (AYC-314) ([#856](https://github.com/ayunis-core/ayunis-core/issues/856)) ([09f94e7](https://github.com/ayunis-core/ayunis-core/commit/09f94e7c09c61fa57f6daa020ab2eaa575dd8d38))
* **webhooks:** add orgId to user.deleted payload (AYC-317) ([#858](https://github.com/ayunis-core/ayunis-core/issues/858)) ([6700497](https://github.com/ayunis-core/ayunis-core/commit/67004978c8e51212c28a61c7d09ad7f8e316d86c))


### Bug Fixes

* **chat-ui:** clarify upload action wording (AYC-318) ([#861](https://github.com/ayunis-core/ayunis-core/issues/861)) ([91504ec](https://github.com/ayunis-core/ayunis-core/commit/91504ec94179dc6cec22e5dcbd8cd44bf262f68c))
* **ci:** restore staging deploys broken by corepack removal in node:26-alpine (AYC-000) ([#886](https://github.com/ayunis-core/ayunis-core/issues/886)) ([96132ef](https://github.com/ayunis-core/ayunis-core/commit/96132ef2e950f69d84cdcece88dea73395372021))
* **deps:** restore dropped pnpm overrides and relock markdownlint bump (AYC-000) ([8b7d44e](https://github.com/ayunis-core/ayunis-core/commit/8b7d44e64b215be2ffd85413a304b865081e6d00))
* **deps:** restore dropped pnpm overrides and relock markdownlint bump (AYC-000) ([#876](https://github.com/ayunis-core/ayunis-core/issues/876)) ([98544b2](https://github.com/ayunis-core/ayunis-core/commit/98544b2d249292c84b7ea528ff81fe13aaacd417))
* **frontend:** send credentials with web manifest fetch to fix 401 (AYC-000) ([#881](https://github.com/ayunis-core/ayunis-core/issues/881)) ([364027c](https://github.com/ayunis-core/ayunis-core/commit/364027c5c3ebc78ae3a7072bd4ef4908410ef858))
* **invites:** allow re-inviting a deleted user's email (AYC-299) ([#850](https://github.com/ayunis-core/ayunis-core/issues/850)) ([9acbf8c](https://github.com/ayunis-core/ayunis-core/commit/9acbf8c066061dd3ee0972a40203bfb2b0a8e11e))
* **models:** read provider api keys from models config namespace (AYC-283) ([#846](https://github.com/ayunis-core/ayunis-core/issues/846)) ([b7b4499](https://github.com/ayunis-core/ayunis-core/commit/b7b4499d2e1a67cc85eca4293110fbade972d9fd))
* **provider-openai:** stop draining stream after finish + usage (AYC-000) ([#885](https://github.com/ayunis-core/ayunis-core/issues/885)) ([541015d](https://github.com/ayunis-core/ayunis-core/commit/541015d1f182817fb1b4a2cab2f3107dd9330c63))
* unblock fresh local setup (CLI, provider boot, env docs, hooks) ([#825](https://github.com/ayunis-core/ayunis-core/issues/825)) ([e38981b](https://github.com/ayunis-core/ayunis-core/commit/e38981b2a1398e2a9c2391c8160834c46b44c673))


### Code Refactoring

* **models:** migrate Gemini chat inference to @ayunis/provider-gemini (AYC-283) ([#837](https://github.com/ayunis-core/ayunis-core/issues/837)) ([f54f174](https://github.com/ayunis-core/ayunis-core/commit/f54f1748aeeac2942082c4e098c6a3b7feecdf42))
* **models:** migrate Mistral chat inference to @ayunis/provider-mistral (AYC-283) ([#836](https://github.com/ayunis-core/ayunis-core/issues/836)) ([abc5013](https://github.com/ayunis-core/ayunis-core/commit/abc5013c48ea2d74dfe566eaa7f24d80211a1db3))
* **models:** migrate Ollama chat inference to @ayunis/provider-ollama (AYC-283) ([#838](https://github.com/ayunis-core/ayunis-core/issues/838)) ([9ac1a30](https://github.com/ayunis-core/ayunis-core/commit/9ac1a305e4e644d58e4d4d5ee9483d709c70fedf))
* **models:** migrate OpenAI chat inference to @ayunis/provider-openai (AYC-283) ([#843](https://github.com/ayunis-core/ayunis-core/issues/843)) ([8ec67e5](https://github.com/ayunis-core/ayunis-core/commit/8ec67e56edd1c29377c9c9a4dfb8e3c39cf84181))


### Documentation

* **testing:** refresh stale seeding and model references in pr-7 investigation (AYC-000) ([41b0f78](https://github.com/ayunis-core/ayunis-core/commit/41b0f782ad07401c1a0cdf1076e3b578f3139b5d))
* **testing:** refresh stale seeding and model references in pr-7 investigation (AYC-000) ([1b4aff3](https://github.com/ayunis-core/ayunis-core/commit/1b4aff3a916b579b88b90215c61f486d6d603e74))


### Miscellaneous

* **deps-actions:** bump actions/checkout from 4 to 7 ([c2191e5](https://github.com/ayunis-core/ayunis-core/commit/c2191e5f72a4116f4484b644e6e11a1b79880a07))
* **deps-actions:** bump actions/checkout from 4 to 7 ([353729e](https://github.com/ayunis-core/ayunis-core/commit/353729e68a5c6039260970b44f2b6c17a6b832ae))
* **deps-actions:** bump actions/upload-artifact from 6 to 7 ([3f9d92e](https://github.com/ayunis-core/ayunis-core/commit/3f9d92ef508f79d1d06b13e7613cb77321918927))
* **deps-actions:** bump googleapis/release-please-action from 4 to 5 ([c019207](https://github.com/ayunis-core/ayunis-core/commit/c01920777f7160181f78637251b097c8d6e3f8ca))
* **deps-actions:** bump pnpm/action-setup from 4 to 6 ([1135f00](https://github.com/ayunis-core/ayunis-core/commit/1135f00285dd0653c235d2238b59f14ae4ff3ff5))
* **deps-actions:** bump pnpm/action-setup from 4 to 6 ([788b9fe](https://github.com/ayunis-core/ayunis-core/commit/788b9fe19ef0c039e672580c7601dca699f6b109))
* **deps-anonymize:** bump fastapi from 0.121.3 to 0.138.0 in /ayunis-core-anonymize ([7fada87](https://github.com/ayunis-core/ayunis-core/commit/7fada87bacf157879ea879ce46d35307256dec2d))
* **deps-anonymize:** bump fastapi in /ayunis-core-anonymize ([adfdbda](https://github.com/ayunis-core/ayunis-core/commit/adfdbdae0d4aec2b3563a9bce4b038553b56b437))
* **deps-anonymize:** bump pydantic from 2.12.5 to 2.13.4 in /ayunis-core-anonymize ([417a856](https://github.com/ayunis-core/ayunis-core/commit/417a85649cf82a75897f29c8b08a0dda8cacfe9a))
* **deps-anonymize:** update uvicorn[standard] requirement from &gt;=0.38.0 to &gt;=0.49.0 in /ayunis-core-anonymize ([c037078](https://github.com/ayunis-core/ayunis-core/commit/c03707857884950ebe50e5a8448fe7b55588a85a))
* **deps-backend:** bump puppeteer-core from 24.37.5 to 25.2.0 in /ayunis-core-backend ([cd8d62b](https://github.com/ayunis-core/ayunis-core/commit/cd8d62bcb17d32b2eddb5a6d25f8e0aa87793ee5))
* **deps-backend:** bump puppeteer-core in /ayunis-core-backend ([cd23f02](https://github.com/ayunis-core/ayunis-core/commit/cd23f02bf0b71106eba24d80b46f887b30e7ec7b))
* **deps-code-execution:** update mypy requirement from &gt;=1.7.0 to &gt;=1.19.1 in /ayunis-core-code-execution ([7a41538](https://github.com/ayunis-core/ayunis-core/commit/7a41538aaf2448f80117e58f64a01325ae4f5636))
* **deps-code-execution:** update pytest-asyncio requirement from &gt;=0.21.1 to &gt;=1.2.0 in /ayunis-core-code-execution ([5982ee0](https://github.com/ayunis-core/ayunis-core/commit/5982ee0aeadc39f247d03bc4c7b1e6dcc2ef0e69))
* **deps-code-execution:** update types-docker requirement from &gt;=6.1.0 to &gt;=7.1.0.20260109 in /ayunis-core-code-execution ([9e2c481](https://github.com/ayunis-core/ayunis-core/commit/9e2c481f25c197f4ccee26f4f7f56eab6c479751))
* **deps-code-execution:** update uvloop requirement from &gt;=0.19.0 to &gt;=0.22.1 in /ayunis-core-code-execution ([9e2914a](https://github.com/ayunis-core/ayunis-core/commit/9e2914a782d3a6e1d320a835175e19b867830945))
* **deps-docker:** bump node from 24-alpine to 26-alpine ([d04d5fa](https://github.com/ayunis-core/ayunis-core/commit/d04d5fada5e9f372164a73bc0e97ca269f07d081))
* **deps-docker:** bump python from 3.12-slim to 3.14-slim in /ayunis-core-code-execution ([38098b5](https://github.com/ayunis-core/ayunis-core/commit/38098b58540deeba495bf9d387bfe635728b5496))
* **deps:** bump @swc/cli from 0.6.0 to 0.8.1 ([a090fe2](https://github.com/ayunis-core/ayunis-core/commit/a090fe2394f9b36c73a02854ee8c3a5e324c543f))
* **deps:** bump @tiptap/react from 3.23.6 to 3.26.1 ([36f9e2b](https://github.com/ayunis-core/ayunis-core/commit/36f9e2bd8421bdbb5a96108b219ce375250ba39c))
* **deps:** bump date-fns from 4.3.0 to 4.4.0 ([9f48b37](https://github.com/ayunis-core/ayunis-core/commit/9f48b374537ca489f05e9feaf0fe89c0f0a32a36))
* **deps:** bump i18next from 25.10.10 to 26.3.1 ([eaa4b58](https://github.com/ayunis-core/ayunis-core/commit/eaa4b58d4d02952761b6600f709d0a05728b2f7b))
* **deps:** bump markdownlint-cli2 from 0.17.2 to 0.22.1 ([d1cf914](https://github.com/ayunis-core/ayunis-core/commit/d1cf9140f87db99282700ee203deace64f8210ff))
* **hooks:** accept ALO- ticket prefix and fix stale comment in commit-msg hook (AYC-000) ([1c3c123](https://github.com/ayunis-core/ayunis-core/commit/1c3c1233cad28a14105d470a3263b85b98918870))
* **hooks:** accept AYC-, ALO-, and LOC- ticket prefixes in commit-msg hook (AYC-000) ([112548d](https://github.com/ayunis-core/ayunis-core/commit/112548d94957ff2fec9cf3cedd18f6871f810636))
* **models:** seed openai, mistral and gemini chat models (AYC-283) ([#847](https://github.com/ayunis-core/ayunis-core/issues/847)) ([3d38160](https://github.com/ayunis-core/ayunis-core/commit/3d3816097ae6c4d4b673c29ae4d590e5bb97f0ee))
* **skills:** refresh deployed agent skills from agentfiles store (AYC-000) ([#882](https://github.com/ayunis-core/ayunis-core/issues/882)) ([3654963](https://github.com/ayunis-core/ayunis-core/commit/36549638ac24b50d8993d4e215b7f009321d55fa))


### CI/CD

* **complexity:** replace lizard gate with ESLint AST rules (AYC-280) ([#849](https://github.com/ayunis-core/ayunis-core/issues/849)) ([35778ac](https://github.com/ayunis-core/ayunis-core/commit/35778acf899024daa06fd4bca742981f3610eee2))
* **complexity:** unify local hook with CI ESLint complexity check (AYC-316) ([#857](https://github.com/ayunis-core/ayunis-core/issues/857)) ([acad889](https://github.com/ayunis-core/ayunis-core/commit/acad889fcd2ad694bf31ea3188d7d0d08c35ff8d))
* **dependabot:** copy locaboo dependabot workflow and config (AYC-000) ([#868](https://github.com/ayunis-core/ayunis-core/issues/868)) ([254bcf0](https://github.com/ayunis-core/ayunis-core/commit/254bcf03a1c7c32d2099549561dd81b70e0e32e0))
* gate root manifest changes through frozen-lockfile audit (AYC-000) ([#878](https://github.com/ayunis-core/ayunis-core/issues/878)) ([bec53c8](https://github.com/ayunis-core/ayunis-core/commit/bec53c8a38d1f5c88b1e79f8bdb549e736c96575))

## [2.7.0](https://github.com/ayunis-core/ayunis-core/compare/v2.6.0...v2.7.0) (2026-06-16)


### Features

* **academy:** add chapter detail view with video player (AYC-238) ([#831](https://github.com/ayunis-core/ayunis-core/issues/831)) ([c47d775](https://github.com/ayunis-core/ayunis-core/commit/c47d7754871c724cd5f08a9089645b047d8d364a))
* **academy:** add user-facing academy page gated by org add-on (AYC-238) ([#829](https://github.com/ayunis-core/ayunis-core/issues/829)) ([1be0d82](https://github.com/ayunis-core/ayunis-core/commit/1be0d82f95cae9e5b66dfd7dc0acc88ae1749dd5))
* **anonymization:** de-anonymize PII tokens at export egress points (AYC-290) ([#827](https://github.com/ayunis-core/ayunis-core/issues/827)) ([ec205b5](https://github.com/ayunis-core/ayunis-core/commit/ec205b57663626f7c443eb6a42d5de6082dc7128))
* **chat:** merge file upload buttons into single delegating button (AYC-292) ([#832](https://github.com/ayunis-core/ayunis-core/issues/832)) ([0399261](https://github.com/ayunis-core/ayunis-core/commit/0399261a6e3d3354e574e2de48570f93f60ff73d))


### Bug Fixes

* **chat:** prevent skill instructions overlapping answer in timeline (AYC-288) ([#830](https://github.com/ayunis-core/ayunis-core/issues/830)) ([c4a5b9d](https://github.com/ayunis-core/ayunis-core/commit/c4a5b9d4cf0d15ff3dacd4e98fda5185d7c0a7a2))

## [2.6.0](https://github.com/ayunis-core/ayunis-core/compare/v2.5.0...v2.6.0) (2026-06-15)


### Features

* **academy:** super-admin academy management with sortable chapters and lessons (AYC-243) ([#810](https://github.com/ayunis-core/ayunis-core/issues/810)) ([7494ea9](https://github.com/ayunis-core/ayunis-core/commit/7494ea916da2665c9fc338b422d7adcb7fd95b62))
* **agent-runtime:** bare agent runtime with hooks — first vertical slice (AYC-148) ([#802](https://github.com/ayunis-core/ayunis-core/issues/802)) ([6d5294d](https://github.com/ayunis-core/ayunis-core/commit/6d5294dd180ef37fff8b3b85d0659e92ec8b09e3))


### Bug Fixes

* **help-center:** Correct Helpcenter Link and better tooltip description (AYC-270) ([#823](https://github.com/ayunis-core/ayunis-core/issues/823)) ([50aff2f](https://github.com/ayunis-core/ayunis-core/commit/50aff2f8989dcee01107f99b2a5b9cce1a632f36))

## [2.5.0](https://github.com/ayunis-core/ayunis-core/compare/v2.4.0...v2.5.0) (2026-06-12)


### Features

* **addons:** add org add-on management with webhook events (AYC-154) ([#804](https://github.com/ayunis-core/ayunis-core/issues/804)) ([a00461d](https://github.com/ayunis-core/ayunis-core/commit/a00461db92e5dc8d1ed15dba58b28d0dde9a38dd))
* **webhooks:** emit usage.collected webhook after each persisted run (AYC-71) ([#534](https://github.com/ayunis-core/ayunis-core/issues/534)) ([25d72e5](https://github.com/ayunis-core/ayunis-core/commit/25d72e5c79deaa4e59e645be50cc8068f1e99e34))
* **webhooks:** enrich usage.collected with user email and name (AYC-88) ([#797](https://github.com/ayunis-core/ayunis-core/issues/797)) ([7a7c167](https://github.com/ayunis-core/ayunis-core/commit/7a7c167bf6ee2c01e90ecff979bd0949ff154ad3))
* **webhooks:** sign outbound webhooks with HMAC-SHA256 (AYC-71) ([#533](https://github.com/ayunis-core/ayunis-core/issues/533)) ([1297d2f](https://github.com/ayunis-core/ayunis-core/commit/1297d2fc8d0e420d54a536791028946f666834e9))


### Bug Fixes

* **webhooks:** emit org.created from create-org use case and dedupe payload (AYC-71) ([#532](https://github.com/ayunis-core/ayunis-core/issues/532)) ([9499e85](https://github.com/ayunis-core/ayunis-core/commit/9499e85b460025a5ab159281f9b4e36c131c210c))

## [2.4.0](https://github.com/ayunis-core/ayunis-core/compare/v2.3.0...v2.4.0) (2026-06-11)


### Features

* **admin-settings:** add org-wide instructions admin page (AYC-219) ([#794](https://github.com/ayunis-core/ayunis-core/issues/794)) ([61dc71e](https://github.com/ayunis-core/ayunis-core/commit/61dc71efd45ff54a449fd38cc3a27e87bf8e7fbc))
* **anonymization:** org-level pii whitelist for anonymous mode (AYC-59) ([#778](https://github.com/ayunis-core/ayunis-core/issues/778)) ([22a7b92](https://github.com/ayunis-core/ayunis-core/commit/22a7b92561946a6351fdc966e1285fd842ed217b))
* **anonymization:** resolve pii mask tokens to original values in chat (AYC-118) ([#789](https://github.com/ayunis-core/ayunis-core/issues/789)) ([45da9eb](https://github.com/ayunis-core/ayunis-core/commit/45da9ebc7db8e47de0ff9ae8bdc1919a09c22a0f))
* **chat:** add integrations to a chat via the plus button (AYC-000) ([#782](https://github.com/ayunis-core/ayunis-core/issues/782)) ([3429064](https://github.com/ayunis-core/ayunis-core/commit/34290646b4d21d493084dbc19dfea1de4571e2cc))
* **models:** show model info and usage tier in model selection (AYC-215) ([#783](https://github.com/ayunis-core/ayunis-core/issues/783)) ([7691c6f](https://github.com/ayunis-core/ayunis-core/commit/7691c6f40da28d4ac663ac12f7aa3efb80c2d6fc))


### Bug Fixes

* **build:** inline frontend VITE_* env vars at image build via secret mount (AYC-217) ([#769](https://github.com/ayunis-core/ayunis-core/issues/769)) ([fd07834](https://github.com/ayunis-core/ayunis-core/commit/fd078343b355570ea92810c46c304dcf30c878ca))
* **integrations:** use marketplace config url instead of hardcoded .de domain (AYC-231) ([#795](https://github.com/ayunis-core/ayunis-core/issues/795)) ([5eaabce](https://github.com/ayunis-core/ayunis-core/commit/5eaabce5e47598365da090f843d2c3d4b6a5c3a8))


### Performance Improvements

* **routing:** use cached /auth/me from route context ([#679](https://github.com/ayunis-core/ayunis-core/issues/679)) ([fb8c85d](https://github.com/ayunis-core/ayunis-core/commit/fb8c85d7d83ce35d60abbc9fee6a17e3c1eb50ca))


### Miscellaneous

* **lint:** format files committed with lint violations (AYC-227) ([#785](https://github.com/ayunis-core/ayunis-core/issues/785)) ([4c67ec0](https://github.com/ayunis-core/ayunis-core/commit/4c67ec0e3bc20d86f0d068022e15052596064663))
* **rag:** remove dead single-item ingest path (AYC-184) ([#784](https://github.com/ayunis-core/ayunis-core/issues/784)) ([9108aa2](https://github.com/ayunis-core/ayunis-core/commit/9108aa29412e6850204e575141f62de8543941a4))

## [2.3.0](https://github.com/ayunis-core/ayunis-core/compare/v2.2.0...v2.3.0) (2026-06-10)


### Features

* **admin-teams:** add search bar to teams overview (AYC-212) ([#768](https://github.com/ayunis-core/ayunis-core/issues/768)) ([583663e](https://github.com/ayunis-core/ayunis-core/commit/583663e2900b2b6922adfd56fbe83bbce08e39ef))


### Bug Fixes

* **chat:** prevent browser auto-translate from corrupting streamed messages (AYC-220) ([#772](https://github.com/ayunis-core/ayunis-core/issues/772)) ([2b1fb09](https://github.com/ayunis-core/ayunis-core/commit/2b1fb092b61b87c31793e81177e960acd881df67))
* **install:** align spacing in install card form layouts (AYC-000) ([#677](https://github.com/ayunis-core/ayunis-core/issues/677)) ([e9ff2a7](https://github.com/ayunis-core/ayunis-core/commit/e9ff2a7bedbe818d8a33e7a73d04d1f38b12c2f5))

## [2.2.0](https://github.com/ayunis-core/ayunis-core/compare/v2.1.0...v2.2.0) (2026-06-05)


### Features

* **crawl:** restrict web crawling to org-bound domains (AYC-190) ([#755](https://github.com/ayunis-core/ayunis-core/issues/755)) ([28e2dfe](https://github.com/ayunis-core/ayunis-core/commit/28e2dfe36e3236356f9e2a306494c8a5060356f7))
* **emails:** redesign transactional emails and add onboarding sequence (AYC-128) ([#664](https://github.com/ayunis-core/ayunis-core/issues/664)) ([b9372a4](https://github.com/ayunis-core/ayunis-core/commit/b9372a4d456578eca220bc1155656c0bf61a57c0))
* **integrations:** let users self-authorize org MCP integrations (AYC-186) ([7b2e281](https://github.com/ayunis-core/ayunis-core/commit/7b2e281a573d7abc1ad3d079b7666fb9d8ae2d32))
* **knowledge-bases:** add link-depth selector for URL sources (AYC-176) ([#751](https://github.com/ayunis-core/ayunis-core/issues/751)) ([d58cad2](https://github.com/ayunis-core/ayunis-core/commit/d58cad240f2309ee92d91a0f033d7a200dab8a6e))


### Bug Fixes

* **embeddings:** add global throttle prioritizing retrieval over ingestion (AYC-182) ([#754](https://github.com/ayunis-core/ayunis-core/issues/754)) ([a320433](https://github.com/ayunis-core/ayunis-core/commit/a3204334cbd8979cf52d11a4968a59970e081159))
* **sources:** batch queue-based document ingestion to stop embedding API floods (AYC-183) ([#752](https://github.com/ayunis-core/ayunis-core/issues/752)) ([5a4e8b1](https://github.com/ayunis-core/ayunis-core/commit/5a4e8b1125dae2ef60572f5701c2a60baa2d2d2a))


### Miscellaneous

* sync [@ayunis](https://github.com/ayunis) components from the registry ([#745](https://github.com/ayunis-core/ayunis-core/issues/745)) ([108d67f](https://github.com/ayunis-core/ayunis-core/commit/108d67ff4b5c4cfa747eeef20bbfcd6948341a77))

## [2.1.0](https://github.com/ayunis-core/ayunis-core/compare/v2.0.0...v2.1.0) (2026-06-01)


### Features

* **subscriptions:** allow super admins to edit monthly credits (AYC-000) ([#730](https://github.com/ayunis-core/ayunis-core/issues/730)) ([ee2052d](https://github.com/ayunis-core/ayunis-core/commit/ee2052d8691e7e15340a62522f3e0ea88de41d97))

## [2.0.0](https://github.com/ayunis-core/ayunis-core/compare/v1.36.0...v2.0.0) (2026-05-29)


### ⚠ BREAKING CHANGES

* **agents:** GET /agents and related endpoints removed. The agentsEnabled feature toggle no longer ships in /api/feature-toggles.

### Features

* **agents:** remove agents feature (superseded by skills) (AYC-165) ([#720](https://github.com/ayunis-core/ayunis-core/issues/720)) ([40be97c](https://github.com/ayunis-core/ayunis-core/commit/40be97c322872443a093e427fd44931d611a623e))
* **skills:** show creator name on shared skills (AYC-11) ([#726](https://github.com/ayunis-core/ayunis-core/issues/726)) ([f7f4d5a](https://github.com/ayunis-core/ayunis-core/commit/f7f4d5aa260a0947c9c0f45996ad59146d267ebf))
* **usage:** consolidate usage into one credit-based monthly view (AYC-171) ([#729](https://github.com/ayunis-core/ayunis-core/issues/729)) ([5838be1](https://github.com/ayunis-core/ayunis-core/commit/5838be1362338af039b86d9f8768697675aa812c))


### Bug Fixes

* **auth:** show password policy on invalid password across reset/invite/settings (AYC-170) ([#727](https://github.com/ayunis-core/ayunis-core/issues/727)) ([ba8d48d](https://github.com/ayunis-core/ayunis-core/commit/ba8d48df75e9409d4db42ecd79c02ba3d0e6d673))
* **ci:** repair pnpm-migrated dependency-cruiser pre-commit (AYC-150) ([#722](https://github.com/ayunis-core/ayunis-core/issues/722)) ([6921afb](https://github.com/ayunis-core/ayunis-core/commit/6921afbbd7e32cbfad4c35fa3ce5a9ae710cc429))
* **models:** expose numeric embedding dimensions enum, unpin @nestjs/swagger (AYC-150) ([#723](https://github.com/ayunis-core/ayunis-core/issues/723)) ([0507160](https://github.com/ayunis-core/ayunis-core/commit/05071609abf06b8bbebe8d7d8ed2960a233cef69))
* **quotas:** skip fair-use for usage-based subscriptions (AYC-72) ([#690](https://github.com/ayunis-core/ayunis-core/issues/690)) ([1bc401d](https://github.com/ayunis-core/ayunis-core/commit/1bc401dea3370881dbec38065a0a3c68b8af8011))


### Miscellaneous

* **lint:** adopt typescript-eslint 8.60 + react-hooks 7.1, unpin (AYC-150) ([#724](https://github.com/ayunis-core/ayunis-core/issues/724)) ([a813dce](https://github.com/ayunis-core/ayunis-core/commit/a813dcebbc72774b6421f594bcda90818f01e4f9))


### Build System

* migrate monorepo to pnpm workspaces (AYC-150) ([#721](https://github.com/ayunis-core/ayunis-core/issues/721)) ([45c547f](https://github.com/ayunis-core/ayunis-core/commit/45c547fa427b56161f2b6e21ba7b9457c82acf4b))

## [1.36.0](https://github.com/ayunis-core/ayunis-core/compare/v1.35.0...v1.36.0) (2026-05-28)


### Features

* **chat:** enable multi-select document upload (AYC-105) ([#715](https://github.com/ayunis-core/ayunis-core/issues/715)) ([9f1b12f](https://github.com/ayunis-core/ayunis-core/commit/9f1b12f950e9e61ff83441cc8ec35c6b17442e59))
* **sources:** upload audio files as RAG sources (AYC-124) ([#716](https://github.com/ayunis-core/ayunis-core/issues/716)) ([f5bb206](https://github.com/ayunis-core/ayunis-core/commit/f5bb20669487054ee525e389cbbc59ca611a9e34))


### Bug Fixes

* **openai-compat:** accept stricter-than-spec request shapes (AYC-000) ([#719](https://github.com/ayunis-core/ayunis-core/issues/719)) ([d401af8](https://github.com/ayunis-core/ayunis-core/commit/d401af8cf4715e63ddd4f75f09ce0dd4faa3ce6f))


### Documentation

* **api-keys:** link admin page to help center (AYC-000) ([#714](https://github.com/ayunis-core/ayunis-core/issues/714)) ([1c0b4de](https://github.com/ayunis-core/ayunis-core/commit/1c0b4de61429610a953818623f0cb9797061acbc))


### CI/CD

* react to ui library releases and open sync PR (AYC-161) ([#718](https://github.com/ayunis-core/ayunis-core/issues/718)) ([8e73d5b](https://github.com/ayunis-core/ayunis-core/commit/8e73d5b5ef1c9551636de27fb42da88180ad046a))

## [1.35.0](https://github.com/ayunis-core/ayunis-core/compare/v1.34.0...v1.35.0) (2026-05-26)


### Features

* **api-keys:** add org-scoped API keys management (AYC-130) ([#698](https://github.com/ayunis-core/ayunis-core/issues/698)) ([d5a9141](https://github.com/ayunis-core/ayunis-core/commit/d5a9141b905157192e993b8422ef7db5e40a5021))
* **openai-compat:** add OpenAI-compatible chat completions endpoint (AYC-132) ([#705](https://github.com/ayunis-core/ayunis-core/issues/705)) ([f925d71](https://github.com/ayunis-core/ayunis-core/commit/f925d71cb656dbfcfc13749b6ab998b350b33bea))
* **ui:** show model name for API in models section (AYC-92) ([#712](https://github.com/ayunis-core/ayunis-core/issues/712)) ([c7082da](https://github.com/ayunis-core/ayunis-core/commit/c7082dad329218b23a6c620961e893525714d7d4))


### Bug Fixes

* **models:** redact prompt content from all inference log sites (AYC-132) ([#704](https://github.com/ayunis-core/ayunis-core/issues/704)) ([d42cde4](https://github.com/ayunis-core/ayunis-core/commit/d42cde4fa7750343c3cc11f1ce185a4fd5884d63))

## [1.34.0](https://github.com/ayunis-core/ayunis-core/compare/v1.33.0...v1.34.0) (2026-05-21)


### Features

* **admin-users:** enable editing user name and email from admin list (AYC-123) ([#695](https://github.com/ayunis-core/ayunis-core/issues/695)) ([1601f13](https://github.com/ayunis-core/ayunis-core/commit/1601f13b0b8f0698d6dcb0fea474aa26742265ad))


### CI/CD

* sync Linear releases after deploys (AYC-126) ([#696](https://github.com/ayunis-core/ayunis-core/issues/696)) ([dd237d6](https://github.com/ayunis-core/ayunis-core/commit/dd237d685d8f34f23440f42e9a8f50f04145c557))

## [1.33.0](https://github.com/ayunis-core/ayunis-core/compare/v1.32.0...v1.33.0) (2026-05-19)


### Features

* **chat:** add copy button to code blocks in chat messages (AYC-106) ([#687](https://github.com/ayunis-core/ayunis-core/issues/687)) ([2a66708](https://github.com/ayunis-core/ayunis-core/commit/2a667089642a605e67c115caf639452c2ab525b4))
* **chat:** feedback Herzebrock Clarholz: trust and clarity tweaks across chat, skills, and settings (AYC-000) ([#691](https://github.com/ayunis-core/ayunis-core/issues/691)) ([d2464c1](https://github.com/ayunis-core/ayunis-core/commit/d2464c1fbed94ef30691efafaedf471e44f7436c))


### Bug Fixes

* **admin-users:** restore actions menu visibility in user list (AYC-112) ([#688](https://github.com/ayunis-core/ayunis-core/issues/688)) ([ba47b26](https://github.com/ayunis-core/ayunis-core/commit/ba47b2687ae09c87255e9c68196eeccb6cd6ee96))
* **chat:** reconcile streaming text with server state to prevent visual truncation (AYC-93) ([#661](https://github.com/ayunis-core/ayunis-core/issues/661)) ([200e05d](https://github.com/ayunis-core/ayunis-core/commit/200e05d14f907ac62f4a5f9164d7558a13e24fb0))

## [1.32.0](https://github.com/ayunis-core/ayunis-core/compare/v1.31.0...v1.32.0) (2026-05-06)


### Features

* **chat:** group tool calls into a collapsible "Working…" timeline (AYC-000) ([#654](https://github.com/ayunis-core/ayunis-core/issues/654)) ([8e38e3a](https://github.com/ayunis-core/ayunis-core/commit/8e38e3ac1cafae4e2b3942df9826ee4c34aba711))
* **uploads:** enforce source and file-size limits for chats, skills, and KBs (AYC-74) ([#646](https://github.com/ayunis-core/ayunis-core/issues/646)) ([f7a75fa](https://github.com/ayunis-core/ayunis-core/commit/f7a75faafec7df4188557c7abb5750a6ddf2a6d9))


### Bug Fixes

* **chat:** block send while uploaded sources are still processing (AYC-94) ([#660](https://github.com/ayunis-core/ayunis-core/issues/660)) ([16cd340](https://github.com/ayunis-core/ayunis-core/commit/16cd3408dd2b6cb0ce0db33f54e8a4c0af1cdac4))
* **chat:** polish tool-use indicator visuals (AYC-94) ([#667](https://github.com/ayunis-core/ayunis-core/issues/667)) ([2b47d39](https://github.com/ayunis-core/ayunis-core/commit/2b47d39431da75314a054a7a1ebdcfd4f17bed38))
* **chat:** rework new-chat submission flow and unify ChatInput states (AYC-94) ([#666](https://github.com/ayunis-core/ayunis-core/issues/666)) ([6cb85ab](https://github.com/ayunis-core/ayunis-core/commit/6cb85abc0c35a5ffa6418321b1df2a4415a80060))
* **dev:** unbreak slot startup and stop clobbering provider keys (AYC-000) ([#665](https://github.com/ayunis-core/ayunis-core/issues/665)) ([7306c73](https://github.com/ayunis-core/ayunis-core/commit/7306c734401ec84c907ef1eaaed4e25f43bf11e7))
* **install:** use native form validation for terms checkbox (AYC-000) ([#658](https://github.com/ayunis-core/ayunis-core/issues/658)) ([e1b7220](https://github.com/ayunis-core/ayunis-core/commit/e1b72202e860c2540315da7e02aae0ea0240caa8))
* **runs:** disable proxy buffering on SSE stream to prevent truncation (AYC-93) ([#656](https://github.com/ayunis-core/ayunis-core/issues/656)) ([a71c145](https://github.com/ayunis-core/ayunis-core/commit/a71c145bf4eea90cda06ca329396732b9e918639))
* **ui:** consistent destructive styling and dropdown icon spacing (AYC-000) ([#644](https://github.com/ayunis-core/ayunis-core/issues/644)) ([4bb4856](https://github.com/ayunis-core/ayunis-core/commit/4bb48562a800b75f7b119fafa50431f9e7d896ea))


### Miscellaneous

* adjust skills (AYC-000) ([#662](https://github.com/ayunis-core/ayunis-core/issues/662)) ([1c75b00](https://github.com/ayunis-core/ayunis-core/commit/1c75b006a3b98c3c9ae5e23fcb2a82b1c462c03d))
* **api:** regenerate frontend client for KB upload changes (AYC-74) ([#649](https://github.com/ayunis-core/ayunis-core/issues/649)) ([2f71e1e](https://github.com/ayunis-core/ayunis-core/commit/2f71e1ef91ad28f85609cbdad6bb1ef10a392d05))

## [1.31.0](https://github.com/ayunis-core/ayunis-core/compare/v1.30.0...v1.31.0) (2026-04-29)


### Features

* **models:** add zero-tier for unrestricted models (AYC-70) ([#630](https://github.com/ayunis-core/ayunis-core/issues/630)) ([10f381f](https://github.com/ayunis-core/ayunis-core/commit/10f381ff09963e9aebbcf5793b54f5455fd26942))
* **rag:** add parent-chunks source FK and delete orphans nightly (AYC-29) ([#583](https://github.com/ayunis-core/ayunis-core/issues/583)) ([5fc5048](https://github.com/ayunis-core/ayunis-core/commit/5fc5048eb481707e286252be644a7026782ab514))
* **super-admin:** add image-generation fair-use limit section (AYC-71) ([#640](https://github.com/ayunis-core/ayunis-core/issues/640)) ([d741b0c](https://github.com/ayunis-core/ayunis-core/commit/d741b0c48d315bfd42d509034d6b3303f5343d76))
* **threads:** delete stale thread sources via nightly cron (AYC-29) ([#580](https://github.com/ayunis-core/ayunis-core/issues/580)) ([0efaf5e](https://github.com/ayunis-core/ayunis-core/commit/0efaf5ee80a35de6ee3981f9fdc844180557ba68))
* **tools:** enforce FAIR_USE_IMAGES quota in generate-image tool (AYC-71) ([#639](https://github.com/ayunis-core/ayunis-core/issues/639)) ([6084299](https://github.com/ayunis-core/ayunis-core/commit/60842990eec32ec09b775c80e71e88d3b8b6d333))


### Bug Fixes

* **tools:** surface fair-use quota error to LLM in generate_image (AYC-71) ([#642](https://github.com/ayunis-core/ayunis-core/issues/642)) ([4121f9a](https://github.com/ayunis-core/ayunis-core/commit/4121f9acc31092b3bd6a745ca7c42071d1715e4d))


### Miscellaneous

* **worktrees:** copy local env files and Claude settings into new worktrees (AYC-000) ([#641](https://github.com/ayunis-core/ayunis-core/issues/641)) ([0881d32](https://github.com/ayunis-core/ayunis-core/commit/0881d3213224bc070ce1c675a7abff2c4e53f92c))

## [1.30.0](https://github.com/ayunis-core/ayunis-core/compare/v1.29.2...v1.30.0) (2026-04-24)


### Features

* **super-admin:** show organization ID on org detail page (AYC-000) ([#615](https://github.com/ayunis-core/ayunis-core/issues/615)) ([fd1a87a](https://github.com/ayunis-core/ayunis-core/commit/fd1a87aa438b4f15aa025747c5ce601066f7327e))
* **teams:** show member count badge on team list and detail (AYC-000) ([#616](https://github.com/ayunis-core/ayunis-core/issues/616)) ([a824816](https://github.com/ayunis-core/ayunis-core/commit/a824816ddc2009d555e18e75fae1af5379d2c6af))


### Bug Fixes

* **artifacts:** png download for diagrams (AYC-68) ([#617](https://github.com/ayunis-core/ayunis-core/issues/617)) ([9a18778](https://github.com/ayunis-core/ayunis-core/commit/9a187784e495efe600d23749f23b15f1fd8af75d))
* **rag:** bulk delete parent chunks when removing a source (AYC-3) ([#609](https://github.com/ayunis-core/ayunis-core/issues/609)) ([6def4a8](https://github.com/ayunis-core/ayunis-core/commit/6def4a8be9ec1ec6acebe22001408fd93ce4e7fd))
* **sidebar:** persist chats collapsible state in localStorage (AYC-64) ([#612](https://github.com/ayunis-core/ayunis-core/issues/612)) ([bb0696d](https://github.com/ayunis-core/ayunis-core/commit/bb0696d3494cc2b563bbfcb569fcf5a9fdb49aaa))
* **tools:** instruct LLM to use plain text in email widget (AYC-20) ([#614](https://github.com/ayunis-core/ayunis-core/issues/614)) ([20796dc](https://github.com/ayunis-core/ayunis-core/commit/20796dc18b1e0acf7fb7c043d73b043bcf1a032a))


### Miscellaneous

* **frontend:** drop redundant tsconfig baseUrl (AYC-000) ([#607](https://github.com/ayunis-core/ayunis-core/issues/607)) ([6e43839](https://github.com/ayunis-core/ayunis-core/commit/6e438397cbdef1fff415012c869e7a8469fb3547))

## [1.29.2](https://github.com/ayunis-core/ayunis-core/compare/v1.29.1...v1.29.2) (2026-04-22)


### Bug Fixes

* **artifacts:** render tables in editor and size word export columns (AYC-56) ([#603](https://github.com/ayunis-core/ayunis-core/issues/603)) ([5dc7e71](https://github.com/ayunis-core/ayunis-core/commit/5dc7e719452190b5d58bd7189816b603b883381c))

## [1.29.1](https://github.com/ayunis-core/ayunis-core/compare/v1.29.0...v1.29.1) (2026-04-22)


### Miscellaneous

* **docker:** bind minio s3 api to host loopback (AYC-000) ([#601](https://github.com/ayunis-core/ayunis-core/issues/601)) ([1eeeb16](https://github.com/ayunis-core/ayunis-core/commit/1eeeb16dbec69956f9ddafcc08e19342c8331693))

## [1.29.0](https://github.com/ayunis-core/ayunis-core/compare/v1.28.0...v1.29.0) (2026-04-20)


### Features

* **anonymize:** replace spaCy NER with GLiNER for multilingual PII detection (AYC-000) ([#570](https://github.com/ayunis-core/ayunis-core/issues/570)) ([2d4ab48](https://github.com/ayunis-core/ayunis-core/commit/2d4ab48a9313e7b4d48808011939ae16822a6395))
* **chat:** add zoom and pan to diagram viewer (AYC-31) ([#588](https://github.com/ayunis-core/ayunis-core/issues/588)) ([6bf029b](https://github.com/ayunis-core/ayunis-core/commit/6bf029b46aefda4c41114740c2d51241da764618))
* **chat:** render mermaid diagram artifacts in the side panel (AYC-31) ([#587](https://github.com/ayunis-core/ayunis-core/issues/587)) ([8795794](https://github.com/ayunis-core/ayunis-core/commit/87957949e3cf8dff0b71da562aecdd1f8a0621bf))


### Bug Fixes

* **anonymize:** drop overlapping GLiNER spans before applying replacements (AYC-000) ([#600](https://github.com/ayunis-core/ayunis-core/issues/600)) ([f4edbd0](https://github.com/ayunis-core/ayunis-core/commit/f4edbd062f06349dd53a1f902184f284d360fb75))
* **db:** make generated_images migration idempotent (AYC-000) ([#596](https://github.com/ayunis-core/ayunis-core/issues/596)) ([b930110](https://github.com/ayunis-core/ayunis-core/commit/b930110e50ad767bd8841392cdb00d699a29a409))
* **db:** remove duplicate startsAt in subscription seed (AYC-000) ([#597](https://github.com/ayunis-core/ayunis-core/issues/597)) ([d0fd7c0](https://github.com/ayunis-core/ayunis-core/commit/d0fd7c0fbfdcc3dfd0793a10d36be754a6234c33))
* **dev:** prevent ./dev up from aborting when .env.dev is missing or stale (AYC-000) ([#599](https://github.com/ayunis-core/ayunis-core/issues/599)) ([83d1433](https://github.com/ayunis-core/ayunis-core/commit/83d1433ddd56866c9ad095b880a09d7b06b1d1d4))
* **threads:** prevent FK violation when adding thread sources (AYC-000) ([#591](https://github.com/ayunis-core/ayunis-core/issues/591)) ([45cc5c9](https://github.com/ayunis-core/ayunis-core/commit/45cc5c90030f3ef186dbe858cbdb2310eb06c899))


### Performance Improvements

* **anonymize:** raise CPU and memory limits for PII detection (AYC-000) ([#598](https://github.com/ayunis-core/ayunis-core/issues/598)) ([294134f](https://github.com/ayunis-core/ayunis-core/commit/294134f181f1cafd19f100a7d33aee4bab9476f2))


### Miscellaneous

* **deps-backend:** bump axios from 1.13.5 to 1.14.0 in /ayunis-core-backend ([#518](https://github.com/ayunis-core/ayunis-core/issues/518)) ([44a81c0](https://github.com/ayunis-core/ayunis-core/commit/44a81c0689513e2996d7b58c6ee91c4231118f83))

## [1.28.0](https://github.com/ayunis-core/ayunis-core/compare/v1.27.0...v1.28.0) (2026-04-20)


### Features

* **prompts:** remove prompts feature and feature flag (AYC-28) ([#579](https://github.com/ayunis-core/ayunis-core/issues/579)) ([e1206f6](https://github.com/ayunis-core/ayunis-core/commit/e1206f6c72be4e90aa4f5d8aebb94ceabd80d482))
* **sentry:** send logs to sentry (AYC-000) ([#489](https://github.com/ayunis-core/ayunis-core/issues/489)) ([49e9f47](https://github.com/ayunis-core/ayunis-core/commit/49e9f47ab6602239e831f80dfe1accab9c8bc6a4))


### Bug Fixes

* **models:** forward images through openai-compatible chat providers (AYC-000) ([#593](https://github.com/ayunis-core/ayunis-core/issues/593)) ([b13a936](https://github.com/ayunis-core/ayunis-core/commit/b13a9365dde275f3d3440f394516e0341d83c8d7))
* **sources:** prevent OOM restarts from large CSV uploads (AYC-000) ([#594](https://github.com/ayunis-core/ayunis-core/issues/594)) ([9096972](https://github.com/ayunis-core/ayunis-core/commit/9096972d1e955eff9dd9a00d283334d7cea55292))


### Miscellaneous

* **tooling:** add wt project hooks for env copy and npm install (AYC-000) ([#592](https://github.com/ayunis-core/ayunis-core/issues/592)) ([5a59089](https://github.com/ayunis-core/ayunis-core/commit/5a59089fe2f66431a5eb8910dca8de0abd563f93))
* **tooling:** clarify module-boundary rule and sync .claude skills (AYC-000) ([#584](https://github.com/ayunis-core/ayunis-core/issues/584)) ([c97dded](https://github.com/ayunis-core/ayunis-core/commit/c97dded224b7f237886a176082df8d086246f683))
* **tooling:** track .claude skills and CLAUDE.md (AYC-000) ([#577](https://github.com/ayunis-core/ayunis-core/issues/577)) ([ba9edb4](https://github.com/ayunis-core/ayunis-core/commit/ba9edb460712273ed32f14e32917a378acefcd51))

## [1.27.0](https://github.com/ayunis-core/ayunis-core/compare/v1.26.1...v1.27.0) (2026-04-16)


### Features

* **marketplace:** add sidebar entry and skills promo linking to marketplace (AYC-000) ([#573](https://github.com/ayunis-core/ayunis-core/issues/573)) ([05960a5](https://github.com/ayunis-core/ayunis-core/commit/05960a5b5b98cf0260f0409d77624c9bbbfb71fe))
* **marketplace:** require terms acceptance before installing a skill (AYC-000) ([#575](https://github.com/ayunis-core/ayunis-core/issues/575)) ([de6fd13](https://github.com/ayunis-core/ayunis-core/commit/de6fd13993e34c02c0b418dc05d8dad1bd0b84ad))
* **marketplace:** require terms acceptance before installing an integration (AYC-000) ([#576](https://github.com/ayunis-core/ayunis-core/issues/576)) ([16a608e](https://github.com/ayunis-core/ayunis-core/commit/16a608e65823d12edd20fadb6e76b38ad452802c))
* **metrics:** track marketplace installs as prometheus counter (AYC-000) ([#574](https://github.com/ayunis-core/ayunis-core/issues/574)) ([3f5e2b8](https://github.com/ayunis-core/ayunis-core/commit/3f5e2b82ec15095bb5876f2af0ba3dc8105fe8f3))
* **skills:** add edit skill tool for modifying existing skills (AYC-000) ([#571](https://github.com/ayunis-core/ayunis-core/issues/571)) ([9bb990a](https://github.com/ayunis-core/ayunis-core/commit/9bb990a613a3e7a0a9d0a1435a9bff4c2e5e0a29))

## [1.26.1](https://github.com/ayunis-core/ayunis-core/compare/v1.26.0...v1.26.1) (2026-04-14)


### Bug Fixes

* **chat:** reset ChatInput state when navigating between chats ([#564](https://github.com/ayunis-core/ayunis-core/issues/564)) ([a11aa6c](https://github.com/ayunis-core/ayunis-core/commit/a11aa6cda607dc94e1e2f510a02f767bc16bd080))
* **db:** align entities with migrations and add schema drift CI check (AYC-000) ([#567](https://github.com/ayunis-core/ayunis-core/issues/567)) ([50b973e](https://github.com/ayunis-core/ayunis-core/commit/50b973e8736df2e25e4b3e3bedd4cc89157df777))
* **models:** update model tier tooltip wording from 'Tier'/'Stufe' to 'Performance & Credit Consumption'/'Leistung & Credit Verbrauch' (AYC-000) ([#566](https://github.com/ayunis-core/ayunis-core/issues/566))  ([098a81d](https://github.com/ayunis-core/ayunis-core/commit/098a81d282d7b3a123d74f342d6c246a462d4907))
* **subscriptions:** exclude trial-period usage from subscription credit budget (AYC-000) ([#568](https://github.com/ayunis-core/ayunis-core/issues/568)) ([b2efdea](https://github.com/ayunis-core/ayunis-core/commit/b2efdea1347c15a32c8488f5f847989c92d04931))
* **super-admin:** add breadcrumbs to org detail page (AYC-9) ([#569](https://github.com/ayunis-core/ayunis-core/issues/569)) ([ab54505](https://github.com/ayunis-core/ayunis-core/commit/ab5450505360705371b93d4b92ac54ffbd059cdf))


### Miscellaneous

* ignore CLAUDE.md (AYC-000) ([#553](https://github.com/ayunis-core/ayunis-core/issues/553)) ([2996c51](https://github.com/ayunis-core/ayunis-core/commit/2996c513be667f8600816ae4b73ebbf38025e281))

## [1.26.0](https://github.com/ayunis-core/ayunis-core/compare/v1.25.0...v1.26.0) (2026-04-08)


### Features

* **quotas:** add model categories and make quota adjustable per category (AYC-109) ([#539](https://github.com/ayunis-core/ayunis-core/issues/539)) ([2021b58](https://github.com/ayunis-core/ayunis-core/commit/2021b58f550e951980a31baaae2120a6aa0cfc19))

## [1.25.0](https://github.com/ayunis-core/ayunis-core/compare/v1.24.0...v1.25.0) (2026-04-07)


### Features

* **sources:** add drag-and-drop file upload dropzone to knowledge base and skill source cards (AYC-000) ([#500](https://github.com/ayunis-core/ayunis-core/issues/500)) ([eae1c36](https://github.com/ayunis-core/ayunis-core/commit/eae1c36f5c03f19697a2d2b0bbdeb0c8b2cc6a81))


### Bug Fixes

* **documents:** handle char exceeded errors in document extract tools gracefully (AYC-000) ([#522](https://github.com/ayunis-core/ayunis-core/issues/522)) ([66f57a9](https://github.com/ayunis-core/ayunis-core/commit/66f57a957689db349375be7f145080a381d821d9))


### Documentation

* bump documented node prerequisite to v24 (AYC-000) ([#529](https://github.com/ayunis-core/ayunis-core/issues/529)) ([a6afeda](https://github.com/ayunis-core/ayunis-core/commit/a6afeda349e1076dfcff416046c4fe9de5d17ff6))


### Miscellaneous

* **deps-backend:** bump @types/node to v24 (AYC-000) ([#527](https://github.com/ayunis-core/ayunis-core/issues/527)) ([6453f19](https://github.com/ayunis-core/ayunis-core/commit/6453f193f63a6aa2eb641ece16f65db37ede8851))
* pin node engines to &gt;=24 (AYC-000) ([#528](https://github.com/ayunis-core/ayunis-core/issues/528)) ([9e45153](https://github.com/ayunis-core/ayunis-core/commit/9e4515358c55b9b7b4563e3d5d945eb97a2a9c17))
* upgrade to node 24 LTS (AYC-000) ([#499](https://github.com/ayunis-core/ayunis-core/issues/499)) ([c001527](https://github.com/ayunis-core/ayunis-core/commit/c001527561e1e79450d97b805d523b109db836a6))

## [1.24.0](https://github.com/ayunis-core/ayunis-core/compare/v1.23.1...v1.24.0) (2026-03-26)


### Features

* **subscriptions:** add edit action to subscription details (AYC-45) ([#511](https://github.com/ayunis-core/ayunis-core/issues/511)) ([24984ef](https://github.com/ayunis-core/ayunis-core/commit/24984ef545c6de4ba538518ec2201a3a50f7153c))
* **subscriptions:** allow subscription start in the future (AYC-45) ([#505](https://github.com/ayunis-core/ayunis-core/issues/505)) ([2ad3dfc](https://github.com/ayunis-core/ayunis-core/commit/2ad3dfc6e0444fa7316fd01038f6bdcca6a79860))

## [1.23.1](https://github.com/ayunis-core/ayunis-core/compare/v1.23.0...v1.23.1) (2026-03-25)


### Bug Fixes

* **ci:** improve formatting of slack message (AYC-000) ([#496](https://github.com/ayunis-core/ayunis-core/issues/496)) ([3ce10aa](https://github.com/ayunis-core/ayunis-core/commit/3ce10aa38766a2a294f76dde71bf64051218cd8d))
* **documents:** narrow instructions for document creation to prefer inline in most cases (AYC-000) ([#498](https://github.com/ayunis-core/ayunis-core/issues/498)) ([8b07077](https://github.com/ayunis-core/ayunis-core/commit/8b0707769497c86d3bf51a3857d3ab9edd45e504))
* **sources:** add hint to loading text that it is save to navigate away (AYC-000) ([#495](https://github.com/ayunis-core/ayunis-core/issues/495)) ([ab5ad1e](https://github.com/ayunis-core/ayunis-core/commit/ab5ad1e6165096fa97ae8c3a4c1b0d39a3ef8224))


### Miscellaneous

* **deps-actions:** bump actions/setup-node from 4 to 6 ([#205](https://github.com/ayunis-core/ayunis-core/issues/205)) ([5c2a0f9](https://github.com/ayunis-core/ayunis-core/commit/5c2a0f9d26dd44739137f28249ba9f079626666f))
* **deps-actions:** bump amannn/action-semantic-pull-request from 5 to 6 ([#207](https://github.com/ayunis-core/ayunis-core/issues/207)) ([cc16c3f](https://github.com/ayunis-core/ayunis-core/commit/cc16c3f9f14782186663024ef3520c2062590cb5))
* **deps-actions:** bump peter-evans/repository-dispatch from 3 to 4 ([#204](https://github.com/ayunis-core/ayunis-core/issues/204)) ([8d1deb0](https://github.com/ayunis-core/ayunis-core/commit/8d1deb056afd58a3447b3548b72e7ec5a88a0256))
* **deps-backend:** bump class-validator from 0.14.3 to 0.15.1 in /ayunis-core-backend ([#372](https://github.com/ayunis-core/ayunis-core/issues/372)) ([3c6e74d](https://github.com/ayunis-core/ayunis-core/commit/3c6e74d62619ed89d91716c9bf9435ff6e2f10c8))
* **deps-backend:** bump eslint-plugin-sonarjs from 3.0.7 to 4.0.2 in /ayunis-core-backend ([#463](https://github.com/ayunis-core/ayunis-core/issues/463)) ([ba1b343](https://github.com/ayunis-core/ayunis-core/commit/ba1b343a117f286b47b04e2997b721aae436ed12))
* **deps-backend:** bump the nest group across 1 directory with 5 updates ([#356](https://github.com/ayunis-core/ayunis-core/issues/356)) ([b16b468](https://github.com/ayunis-core/ayunis-core/commit/b16b46862513c870912fb8186f9716f865cfa63d))

## [1.23.0](https://github.com/ayunis-core/ayunis-core/compare/v1.22.1...v1.23.0) (2026-03-24)


### Features

* **skills:** process uploads async (AYC-108) ([#492](https://github.com/ayunis-core/ayunis-core/issues/492)) ([8108245](https://github.com/ayunis-core/ayunis-core/commit/810824560e7d50d878811a821569527626eb13a3))
* **sources:** process uploads async (AYC-108) ([#458](https://github.com/ayunis-core/ayunis-core/issues/458)) ([7d55889](https://github.com/ayunis-core/ayunis-core/commit/7d5588905aaf41378a43b9c833e66f34b91acd5d))
* **ui:** improve visual cues for navigation (AYC-000) ([#493](https://github.com/ayunis-core/ayunis-core/issues/493)) ([f2ded29](https://github.com/ayunis-core/ayunis-core/commit/f2ded2994524cb742bfb9542c134f6b92a8d19d7))


### Bug Fixes

* **sources:** fix async create and delete chain (AYC-108) ([#490](https://github.com/ayunis-core/ayunis-core/issues/490)) ([53c117e](https://github.com/ayunis-core/ayunis-core/commit/53c117ee9876d87d792599b1eba9bf7554ec3dea))

## [1.22.1](https://github.com/ayunis-core/ayunis-core/compare/v1.22.0...v1.22.1) (2026-03-24)


### Bug Fixes

* **models:** handle null cost fields in model update validation (AYC-000) ([#486](https://github.com/ayunis-core/ayunis-core/issues/486)) ([994e637](https://github.com/ayunis-core/ayunis-core/commit/994e637e8aa524501492448e6604e1d7abd66b39))
* **threads:** remove textSourceDetails eager loading from thread queries (AYC-000) ([#487](https://github.com/ayunis-core/ayunis-core/issues/487)) ([de5bd39](https://github.com/ayunis-core/ayunis-core/commit/de5bd39633217a0f7f2403c9e636b38d5e4ed0f2))

## [1.22.0](https://github.com/ayunis-core/ayunis-core/compare/v1.21.1...v1.22.0) (2026-03-23)


### Features

* **letterheads:** Allow letterheads for pdf exports of documents (AYC-101) ([#480](https://github.com/ayunis-core/ayunis-core/issues/480)) ([5e6d17d](https://github.com/ayunis-core/ayunis-core/commit/5e6d17dbc1e5df74b16029c37bbb39498762e2e7))
* open markdown links in new window with target=_blank ([#475](https://github.com/ayunis-core/ayunis-core/issues/475)) ([b87170e](https://github.com/ayunis-core/ayunis-core/commit/b87170e5ce1cf3f8b3d81170ca80e4ee89ee910f))
* **super-admin:** show pw reset link to user after triggering pw reset (AYC-000) ([#479](https://github.com/ayunis-core/ayunis-core/issues/479)) ([5f17e14](https://github.com/ayunis-core/ayunis-core/commit/5f17e146ebc2f58ef0f4ef7e27069a5aaa57d421))


### Bug Fixes

* **sources:** bulk create embeddings (AYC-000) ([#484](https://github.com/ayunis-core/ayunis-core/issues/484)) ([143e4d8](https://github.com/ayunis-core/ayunis-core/commit/143e4d8824cc32e9e60d70f077bd7f6895771ac9))
* **sources:** do not bypass error handling on ingestion (AYC-000) ([#485](https://github.com/ayunis-core/ayunis-core/issues/485)) ([5336dfd](https://github.com/ayunis-core/ayunis-core/commit/5336dfda548c67f057e8fd6e3dc718284d259bb1))
* **sources:** lazy load sources to avoid out of memory errors (AYC-000) ([#481](https://github.com/ayunis-core/ayunis-core/issues/481)) ([a9e7823](https://github.com/ayunis-core/ayunis-core/commit/a9e78235b0d03214262585d6d9cb180d6ec77796))
* **super-admin:** update openapi spec (AYC-000) ([#483](https://github.com/ayunis-core/ayunis-core/issues/483)) ([e9a0094](https://github.com/ayunis-core/ayunis-core/commit/e9a00940b7143807d3b0cbd12d6983b925c32e65))

## [1.21.1](https://github.com/ayunis-core/ayunis-core/compare/v1.21.0...v1.21.1) (2026-03-23)


### Bug Fixes

* **chat:** preserve display-only tool_use messages from cleanup deletion (AYC-000) ([#476](https://github.com/ayunis-core/ayunis-core/issues/476)) ([f912bf1](https://github.com/ayunis-core/ayunis-core/commit/f912bf15cd44d9d22e98c21fe94c62d1456c48fd))

## [1.21.0](https://github.com/ayunis-core/ayunis-core/compare/v1.20.1...v1.21.0) (2026-03-20)


### Features

* **AYC-77:** add month filter and total credits to admin user usage table ([#451](https://github.com/ayunis-core/ayunis-core/issues/451)) ([36b6302](https://github.com/ayunis-core/ayunis-core/commit/36b63023ee32d5b0e1eb38159abab1d07ba3b2bb))
* **AYC-77:** display credits instead of tokens in user usage tables ([#449](https://github.com/ayunis-core/ayunis-core/issues/449)) ([48f7613](https://github.com/ayunis-core/ayunis-core/commit/48f7613376464234655a020c623429d56ebd473f))
* **AYC-77:** show usage tab for usage-based subscriptions instead of non-cloud only ([#447](https://github.com/ayunis-core/ayunis-core/issues/447)) ([eb69796](https://github.com/ayunis-core/ayunis-core/commit/eb6979674f75a7444ea5c8520b1756dca076cab9))


### Bug Fixes

* **AYC-000:** map transient mistral api errors to service busy/timeout responses ([#455](https://github.com/ayunis-core/ayunis-core/issues/455)) ([bc1ca5d](https://github.com/ayunis-core/ayunis-core/commit/bc1ca5deb37077e474f0841df8707c6675b1a1ec))
* **AYC-000:** prevent orphaned tool_use in message cleanup and context trimming ([#438](https://github.com/ayunis-core/ayunis-core/issues/438)) ([4a6d6f0](https://github.com/ayunis-core/ayunis-core/commit/4a6d6f0f4b38e7a43095ac19f5fc20dc408f8442))
* **AYC-000:** save source assignments directly to avoid TypeORM cascade orphan bug ([#460](https://github.com/ayunis-core/ayunis-core/issues/460)) ([2d3cd5e](https://github.com/ayunis-core/ayunis-core/commit/2d3cd5e513d907f9f4e3cd347826a129a6e4bf95))
* **AYC-000:** use shared error handler for knowledge base document uploads ([#456](https://github.com/ayunis-core/ayunis-core/issues/456)) ([0451be4](https://github.com/ayunis-core/ayunis-core/commit/0451be42b9d4c2371809c2527d19a77ebd24a367))

## [1.20.1](https://github.com/ayunis-core/ayunis-core/compare/v1.20.0...v1.20.1) (2026-03-18)


### Bug Fixes

* **AYC-000:** add SSE heartbeat to prevent stream disconnects during long LLM pauses ([#445](https://github.com/ayunis-core/ayunis-core/issues/445)) ([9b5d4d6](https://github.com/ayunis-core/ayunis-core/commit/9b5d4d65e2da0337cd6f62275bf76a814deb89c0))

## [1.20.0](https://github.com/ayunis-core/ayunis-core/compare/v1.19.0...v1.20.0) (2026-03-18)


### Features

* **admin-settings:** add hint about team-specific model restrictions on models page ([#439](https://github.com/ayunis-core/ayunis-core/issues/439)) ([78065ae](https://github.com/ayunis-core/ayunis-core/commit/78065ae6dc6695dfb38fc0d52bf01150cbef355d))
* **AYC-106:** add security settings page with IP allow list management ([#400](https://github.com/ayunis-core/ayunis-core/issues/400)) ([fbf5052](https://github.com/ayunis-core/ayunis-core/commit/fbf50520bd1c0344c10339b68513f9d59272dfd0))


### Bug Fixes

* **AYC-000:** add retry and fix status code check in mistral transcription service ([#436](https://github.com/ayunis-core/ayunis-core/issues/436)) ([7118ff1](https://github.com/ayunis-core/ayunis-core/commit/7118ff19eacd7e94877e7069c60b04c8b3860bb4))
* **AYC-000:** add retry with backoff to mistral embeddings handler ([#435](https://github.com/ayunis-core/ayunis-core/issues/435)) ([2e7533e](https://github.com/ayunis-core/ayunis-core/commit/2e7533ec0f93cf744cca03a87d31d04039693dd1))
* **AYC-000:** make mistral file cleanup best-effort in file retriever ([#437](https://github.com/ayunis-core/ayunis-core/issues/437)) ([c0c1930](https://github.com/ayunis-core/ayunis-core/commit/c0c19300a30572c2d61a8fba97b1ef5ab53a8521))
* **AYC-000:** return 422 for url retrieval failures instead of 500 ([#440](https://github.com/ayunis-core/ayunis-core/issues/440)) ([98698fa](https://github.com/ayunis-core/ayunis-core/commit/98698fa431a1fade88819ca080067108238a5d56))
* **AYC-000:** use SentryGlobalFilter for reliable 5xx error reporting ([#442](https://github.com/ayunis-core/ayunis-core/issues/442)) ([122fa74](https://github.com/ayunis-core/ayunis-core/commit/122fa74d27c2a570aef6429d5165d84bc3e917de))
* **AYC-106:** wrap security settings page content in card ([#444](https://github.com/ayunis-core/ayunis-core/issues/444)) ([90d609f](https://github.com/ayunis-core/ayunis-core/commit/90d609ff13a60dea9f841c8c6831811396dd5af7))


### Code Refactoring

* **AYC-000:** rewrite bedrock handlers to extend base anthropic classes ([#443](https://github.com/ayunis-core/ayunis-core/issues/443)) ([e60bc9b](https://github.com/ayunis-core/ayunis-core/commit/e60bc9b0cb1df814884c056ff451a166de4fefb4))

## [1.19.0](https://github.com/ayunis-core/ayunis-core/compare/v1.18.0...v1.19.0) (2026-03-17)


### Features

* **AYC-000:** add structured validation error handling for forms ([#396](https://github.com/ayunis-core/ayunis-core/issues/396)) ([a9b2d45](https://github.com/ayunis-core/ayunis-core/commit/a9b2d45541e633f4686b1f0d0bf5d8f807c8cbe4))


### Bug Fixes

* **AYC-000:** auto-save unsaved editor changes before artifact export ([#431](https://github.com/ayunis-core/ayunis-core/issues/431)) ([0ad68fb](https://github.com/ayunis-core/ayunis-core/commit/0ad68fb495feb2011a44633d0a68f11e3dbd7f4b))
* **AYC-000:** preserve chat scroll position when opening artifact editor ([#434](https://github.com/ayunis-core/ayunis-core/issues/434)) ([b246c30](https://github.com/ayunis-core/ayunis-core/commit/b246c300ff7b139544986741ef2760ca2a8350ef))
* **AYC-000:** prevent AI from overwriting user edits to artifacts ([#432](https://github.com/ayunis-core/ayunis-core/issues/432)) ([288378e](https://github.com/ayunis-core/ayunis-core/commit/288378e960fab13a851e4355f4c691183f862462))
* **AYC-000:** resolve frontend lint errors and warnings ([#433](https://github.com/ayunis-core/ayunis-core/issues/433)) ([8055d6a](https://github.com/ayunis-core/ayunis-core/commit/8055d6a93e1f4b3f4503254332a360da4f922c7a))
* **AYC-000:** support text/plain content type in url retriever ([#427](https://github.com/ayunis-core/ayunis-core/issues/427)) ([5237aea](https://github.com/ayunis-core/ayunis-core/commit/5237aea07f7a94119ff39440887bc5be15ebd292))


### Code Refactoring

* **AYC-000:** move department list ownership to frontend ([#430](https://github.com/ayunis-core/ayunis-core/issues/430)) ([4834a6c](https://github.com/ayunis-core/ayunis-core/commit/4834a6c0b8c72554d52b52c08d3e48e3308a7a33))


### Miscellaneous

* **AYC-000:** remove product knowledge tool and fix department enum derivation ([#428](https://github.com/ayunis-core/ayunis-core/issues/428)) ([1348481](https://github.com/ayunis-core/ayunis-core/commit/13484815e5ce07e5eb8612067184a82e99748ca3))
* **deps-anonymize:** bump presidio-analyzer from 2.2.361 to 2.2.362 in /ayunis-core-anonymize ([#370](https://github.com/ayunis-core/ayunis-core/issues/370)) ([5b4f10e](https://github.com/ayunis-core/ayunis-core/commit/5b4f10ee5455cdd1b48bf809683b6ae24adcfd50))
* **deps-backend:** bump @aws-sdk/client-bedrock-runtime from 3.995.0 to 3.1009.0 in /ayunis-core-backend ([#371](https://github.com/ayunis-core/ayunis-core/issues/371)) ([3ba6f15](https://github.com/ayunis-core/ayunis-core/commit/3ba6f15cd3228db016286c11805fb094a7cf48c3))
* **deps-backend:** bump ajv from 8.17.1 to 8.18.0 in /ayunis-core-backend ([#218](https://github.com/ayunis-core/ayunis-core/issues/218)) ([f664581](https://github.com/ayunis-core/ayunis-core/commit/f6645817415eb9c16a559f07eb8c70983f1364a5))
* **deps-backend:** bump jest from 30.2.0 to 30.3.0 in /ayunis-core-backend in the testing group ([#369](https://github.com/ayunis-core/ayunis-core/issues/369)) ([e2e3774](https://github.com/ayunis-core/ayunis-core/commit/e2e3774aff9e1ba7ff8b0caf93e0087e77f62206))
* **deps-backend:** bump prettier from 3.6.2 to 3.8.1 in /ayunis-core-backend ([#208](https://github.com/ayunis-core/ayunis-core/issues/208)) ([a5a14f1](https://github.com/ayunis-core/ayunis-core/commit/a5a14f1bc3e2f34ce67c8a285ee6e338d37f2142))
* **deps-frontend:** bump @base-ui/react from 1.1.0 to 1.2.0 in /ayunis-core-frontend ([#212](https://github.com/ayunis-core/ayunis-core/issues/212)) ([1334b5f](https://github.com/ayunis-core/ayunis-core/commit/1334b5f1c1221b9fb216b1a31e748fda8f34759b))
* **deps-frontend:** bump @tailwindcss/vite from 4.1.8 to 4.2.0 in /ayunis-core-frontend ([#213](https://github.com/ayunis-core/ayunis-core/issues/213)) ([9d6f958](https://github.com/ayunis-core/ayunis-core/commit/9d6f95811b508dc8946e43456b9424612df9f3cf))
* **deps-frontend:** bump the radix group across 1 directory with 2 updates ([#368](https://github.com/ayunis-core/ayunis-core/issues/368)) ([ed9d49a](https://github.com/ayunis-core/ayunis-core/commit/ed9d49a995e4bd1d70173641deb9a14d2574d6cd))
* **deps-frontend:** bump the tanstack group across 1 directory with 4 updates ([#195](https://github.com/ayunis-core/ayunis-core/issues/195)) ([e75bcad](https://github.com/ayunis-core/ayunis-core/commit/e75bcad49e442e86bcc1c0bb05cc4cc22b760ca3))
* **deps:** bump knip from 5.84.1 to 5.86.0 ([#337](https://github.com/ayunis-core/ayunis-core/issues/337)) ([00a8073](https://github.com/ayunis-core/ayunis-core/commit/00a80736d7d23f249fdc2a96eb9381feff9ab94e))

## [1.18.0](https://github.com/ayunis-core/ayunis-core/compare/v1.17.1...v1.18.0) (2026-03-16)


### Features

* **AYC-107:** collect department for new users ([#389](https://github.com/ayunis-core/ayunis-core/issues/389)) ([2bc52d3](https://github.com/ayunis-core/ayunis-core/commit/2bc52d30ad56cb32bd04be3934974d51e299e593))
* **AYC-77:** restrict models for teams ([#383](https://github.com/ayunis-core/ayunis-core/issues/383)) ([f463504](https://github.com/ayunis-core/ayunis-core/commit/f463504ddbbf5ba9f1b84cdca093d84cccde512b))


### Bug Fixes

* **AYC-000:** auto-reload on stale chunk load errors after deployment ([#375](https://github.com/ayunis-core/ayunis-core/issues/375)) ([4b40b7e](https://github.com/ayunis-core/ayunis-core/commit/4b40b7ef846665c0f6a396920cdee98b21fab548))
* **AYC-000:** stagger mistral API calls to avoid rate limit ([#376](https://github.com/ayunis-core/ayunis-core/issues/376)) ([46272e7](https://github.com/ayunis-core/ayunis-core/commit/46272e76243a550ae8bed3dc6cb1247b880c43fd))
* **AYC-000:** strip unsupported json schema formats for openai function calling ([#381](https://github.com/ayunis-core/ayunis-core/issues/381)) ([341b1e9](https://github.com/ayunis-core/ayunis-core/commit/341b1e9aefcf69b8efa6c489d0dc5360838a32df))

## [1.17.1](https://github.com/ayunis-core/ayunis-core/compare/v1.17.0...v1.17.1) (2026-03-12)


### Bug Fixes

* **AYC-000:** fix microphone issues on safari ([#361](https://github.com/ayunis-core/ayunis-core/issues/361)) ([d20691c](https://github.com/ayunis-core/ayunis-core/commit/d20691c4d9afadc73a75da26b37ca872fea55470))
* **AYC-000:** fix sql query for skill removal ([#360](https://github.com/ayunis-core/ayunis-core/issues/360)) ([81edae2](https://github.com/ayunis-core/ayunis-core/commit/81edae2985386369d1302b587eabd8d17975e993))
* **AYC-000:** improve prompt to avoid content warning flag from ms azure ([#357](https://github.com/ayunis-core/ayunis-core/issues/357)) ([1b1cd27](https://github.com/ayunis-core/ayunis-core/commit/1b1cd27247085c39e61f63afc3f1aa22ce55c9b1))
* **AYC-000:** make thread deletion idempotent to prevent stale-cache errors ([#363](https://github.com/ayunis-core/ayunis-core/issues/363)) ([4942b84](https://github.com/ayunis-core/ayunis-core/commit/4942b84b2fefb6290f85c91090dd5dab70baacb5))
* **AYC-000:** only add 5xx errors to sentry ([#364](https://github.com/ayunis-core/ayunis-core/issues/364)) ([715e51c](https://github.com/ayunis-core/ayunis-core/commit/715e51cd35efa8ec40aad75cf0029ad7e6ebc6d2))
* **AYC-000:** preserve newlines on message clipboard copy ([#362](https://github.com/ayunis-core/ayunis-core/issues/362)) ([de7c946](https://github.com/ayunis-core/ayunis-core/commit/de7c94660e0a6ba0556fe207a27842f6dcee2e3a))
* **AYC-000:** show helpful error for URLs pointing to PDFs ([#358](https://github.com/ayunis-core/ayunis-core/issues/358)) ([ea24a79](https://github.com/ayunis-core/ayunis-core/commit/ea24a79b54fef30301694ec793c388e14eab5a15))

## [1.17.0](https://github.com/ayunis-core/ayunis-core/compare/v1.16.0...v1.17.0) (2026-03-11)


### Features

* **AYC-000:** add artifact editor widget (Tiptap WYSIWYG) and API hooks ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add artifacts backend domain module (entities, ports, use cases) ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add artifacts database migration (CreateArtifactsTables) ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add artifacts export infrastructure (DOCX/PDF via html-to-docx and puppeteer) ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add artifacts HTTP controller, DTOs, and NestJS module wiring ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add artifacts persistence layer (records, mappers, repository) ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add backend execution handlers for create_document and update_document tools ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add create_document/update_document tools and wire into run pipeline ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add document chat widgets, ChatMessage integration, and split-pane layout ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** regenerate frontend API client and install Tiptap/resizable-panels deps ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** show success toast when artifact is saved ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** support hybrid displayable+executable tools and update result collector ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** update frontend API client with complete artifacts schemas ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-91:** add artifacts backend domain module (entities, ports, use cases) ([#223](https://github.com/ayunis-core/ayunis-core/issues/223)) ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-91:** finalize artifacts ([#351](https://github.com/ayunis-core/ayunis-core/issues/351)) ([bb74e88](https://github.com/ayunis-core/ayunis-core/commit/bb74e88cd9b50db0c32f7c7e1389f8b8383e85a4))


### Bug Fixes

* **AYC-000:** add i18n, fix editor sync, prevent duplicate calls, validate link URLs ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add server-side HTML sanitization to prevent stored XSS in artifacts ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** add unique constraint on artifact version number with retry-on-conflict ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** avoid mutating React state in sortedMessages useMemo ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** enforce content size limit in artifact use cases for tool pipeline ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** fix repo name for docs update ([#353](https://github.com/ayunis-core/ayunis-core/issues/353)) ([861e324](https://github.com/ayunis-core/ayunis-core/commit/861e324121ccc9e3b58ff36aa6a9f217ebfc05c2))
* **AYC-000:** prefer most recent artifact when matching by title in CreateDocumentWidget ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** prevent Puppeteer browser leak on concurrent relaunch, fix lazy import placement ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** regenerate artifacts migration after rebase on main ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** remove agentfiles from git tracking ([#352](https://github.com/ayunis-core/ayunis-core/issues/352)) ([e938848](https://github.com/ayunis-core/ayunis-core/commit/e9388482db26c279c637b7d53e7b02696f58fd61))
* **AYC-000:** replace unsafe double cast with runtime type check in useExportArtifact ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** resolve artifact id from thread artifacts so widget stays clickable ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** validate thread ownership before creating artifacts ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-91:** execute hybrid displayable+executable tools before exiting run loop ([#287](https://github.com/ayunis-core/ayunis-core/issues/287)) ([407438e](https://github.com/ayunis-core/ayunis-core/commit/407438e48cc6b4e523cdba5d1a18852f58a10643))
* **AYC-91:** fix artifact PDF/DOCX export and UX issues ([#224](https://github.com/ayunis-core/ayunis-core/issues/224)) ([d9a222a](https://github.com/ayunis-core/ayunis-core/commit/d9a222a3de5e9915ad076e7c9b692b791e20150b))
* **AYC-91:** replace html-to-docx with docx library for reliable DOCX export ([#288](https://github.com/ayunis-core/ayunis-core/issues/288)) ([b8c28f0](https://github.com/ayunis-core/ayunis-core/commit/b8c28f0315c7cb9c33720da9737d2d58cf6e6340))


### Performance Improvements

* **AYC-000:** lazy-load ArtifactEditor to reduce initial chat page bundle ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))
* **AYC-000:** reuse persistent Puppeteer browser instance for PDF exports ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))


### Code Refactoring

* **AYC-000:** remove mutation logic from frontend document widgets ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))


### Documentation

* **AYC-000:** fix incorrect directory paths in artifacts SUMMARY.md ([34a1c35](https://github.com/ayunis-core/ayunis-core/commit/34a1c355e75d82af9a7efa046a5a8a7e093da8b3))

## [1.16.0](https://github.com/ayunis-core/ayunis-core/compare/v1.15.0...v1.16.0) (2026-03-09)


### Features

* **AYC-000:** show skill icon and name in activate skill chat widget ([#338](https://github.com/ayunis-core/ayunis-core/issues/338)) ([91f98a8](https://github.com/ayunis-core/ayunis-core/commit/91f98a84de4b4e51db6195aceb457faa30cd871f))
* **AYC-103:** add conditional form controls and inline active toggle for skill templates ([#320](https://github.com/ayunis-core/ayunis-core/issues/320)) ([808a5c2](https://github.com/ayunis-core/ayunis-core/commit/808a5c263ae55ee19ef8077a78335bcd330620a2))
* **AYC-103:** route activate_skill by prefix and update docs ([#315](https://github.com/ayunis-core/ayunis-core/issues/315)) ([c17fbe5](https://github.com/ayunis-core/ayunis-core/commit/c17fbe5c638efb2e33b48fad0cd6ac9c3bdcfaf8))
* **AYC-104:** enable txt file upload as text source ([#333](https://github.com/ayunis-core/ayunis-core/issues/333)) ([fb64484](https://github.com/ayunis-core/ayunis-core/commit/fb64484ff4586091096b119e6bf5f8343c3cdc60))
* **AYC-105:** add super admins management page with list, promote, and demote ([#342](https://github.com/ayunis-core/ayunis-core/issues/342)) ([273cebe](https://github.com/ayunis-core/ayunis-core/commit/273cebeb6ac802ace89be9ec9405064edd568cb2))
* **AYC-99:** make knowledge bases shareable ([#335](https://github.com/ayunis-core/ayunis-core/issues/335)) ([61933d9](https://github.com/ayunis-core/ayunis-core/commit/61933d9e0115aef66198277b618f868ac0136595))


### Bug Fixes

* **AYC-000:** pass defaultActive and defaultPinned when creating pre-created skill templates ([#340](https://github.com/ayunis-core/ayunis-core/issues/340)) ([98d4446](https://github.com/ayunis-core/ayunis-core/commit/98d44468d3d068d14b50d003de36e234f22f1986))
* **AYC-000:** relax skill name validation and surface errors as 400 ([#336](https://github.com/ayunis-core/ayunis-core/issues/336)) ([79f7a1a](https://github.com/ayunis-core/ayunis-core/commit/79f7a1a6bd34038f4efb2b13e49ccf56e09e82bf))


### Code Refactoring

* **AYC-103:** move STI columns to child record and add generic to findActiveByMode ([#339](https://github.com/ayunis-core/ayunis-core/issues/339)) ([817ce8c](https://github.com/ayunis-core/ayunis-core/commit/817ce8c3fa2a91924d711c24e2f01c1e42a9d836))

## [1.15.0](https://github.com/ayunis-core/ayunis-core/compare/v1.14.2...v1.15.0) (2026-03-05)


### Features

* **AYC-000:** add tool usage prometheus metric ([#331](https://github.com/ayunis-core/ayunis-core/issues/331)) ([cca5de3](https://github.com/ayunis-core/ayunis-core/commit/cca5de3714e640f35b89176f4ff366b14ee515cd))

## [1.14.2](https://github.com/ayunis-core/ayunis-core/compare/v1.14.1...v1.14.2) (2026-03-05)


### Bug Fixes

* **AYC-000:** reword personalization prompts to avoid azure content filter ([#329](https://github.com/ayunis-core/ayunis-core/issues/329)) ([1381341](https://github.com/ayunis-core/ayunis-core/commit/1381341aecc83b1fe5a61b7c1f38f1819ab89028))

## [1.14.1](https://github.com/ayunis-core/ayunis-core/compare/v1.14.0...v1.14.1) (2026-03-05)


### Bug Fixes

* **AYC-000:** resolve skill slug to original name before activation lookup ([#327](https://github.com/ayunis-core/ayunis-core/issues/327)) ([dea14a4](https://github.com/ayunis-core/ayunis-core/commit/dea14a4ae19aef8f24bb41d01b61bf1a40b32776))

## [1.14.0](https://github.com/ayunis-core/ayunis-core/compare/v1.13.1...v1.14.0) (2026-03-05)


### Features

* **AYC-000:** add own/shared tabs to skills page and remove active badge ([#324](https://github.com/ayunis-core/ayunis-core/issues/324)) ([d432a31](https://github.com/ayunis-core/ayunis-core/commit/d432a31e992fb1dc855c9afb2830b098e0827891))


### Bug Fixes

* **AYC-000:** hide greeting when personalization card is active ([#325](https://github.com/ayunis-core/ayunis-core/issues/325)) ([e451d3d](https://github.com/ayunis-core/ayunis-core/commit/e451d3d6787878bb134924b338541e26e5c035ac))

## [1.13.1](https://github.com/ayunis-core/ayunis-core/compare/v1.13.0...v1.13.1) (2026-03-05)


### Bug Fixes

* **AYC-000:** allow parentheses in skill names ([#323](https://github.com/ayunis-core/ayunis-core/issues/323)) ([7df56a5](https://github.com/ayunis-core/ayunis-core/commit/7df56a53744070b65d2626a744e52f268731513c))
* **AYC-000:** skip orphaned agents and prompts in skills migration ([#321](https://github.com/ayunis-core/ayunis-core/issues/321)) ([3a2718b](https://github.com/ayunis-core/ayunis-core/commit/3a2718bb67f36d4db76169b399b9114eddf5780b))

## [1.13.0](https://github.com/ayunis-core/ayunis-core/compare/v1.12.0...v1.13.0) (2026-03-05)


### Features

* **AYC-000:** add help button to new chat page ([#312](https://github.com/ayunis-core/ayunis-core/issues/312)) ([587335a](https://github.com/ayunis-core/ayunis-core/commit/587335af71a22dfdf44c81f12ae1f95fb1a789f1))
* **AYC-000:** add help center links to pages and cards ([#299](https://github.com/ayunis-core/ayunis-core/issues/299)) ([9fa44cf](https://github.com/ayunis-core/ayunis-core/commit/9fa44cf889cdab0dcc8e0b1367bd773b1d5bd1f0))
* **AYC-000:** migrate agents and prompts to skills ([#302](https://github.com/ayunis-core/ayunis-core/issues/302)) ([c647b40](https://github.com/ayunis-core/ayunis-core/commit/c647b40a86e7267aeff60ca89b598037940d9287))
* **AYC-102:** add personalization card and wire into new chat page ([#307](https://github.com/ayunis-core/ayunis-core/issues/307)) ([0c66eec](https://github.com/ayunis-core/ayunis-core/commit/0c66eecaf097fc274d9efe40e600bc1022368016))
* **AYC-103:** add super admin skill templates frontend page ([#311](https://github.com/ayunis-core/ayunis-core/issues/311)) ([c8972fe](https://github.com/ayunis-core/ayunis-core/commit/c8972fedc83e7925c79e67096a41bc1fc7ea26d7))


### Bug Fixes

* **AYC-000:** check for existing invite before insert and fix smtp host in dev script ([#301](https://github.com/ayunis-core/ayunis-core/issues/301)) ([b4919d4](https://github.com/ayunis-core/ayunis-core/commit/b4919d474d8b572bb5a79d21abeebdf7f2728293))
* **AYC-000:** remove stale model registry cache so new catalog models are immediately available ([#303](https://github.com/ayunis-core/ayunis-core/issues/303)) ([255aeb6](https://github.com/ayunis-core/ayunis-core/commit/255aeb6b795dbf0caee98a133dfe18d4dfc10e50))
* **AYC-000:** skip jwt auth for metrics endpoint ([#304](https://github.com/ayunis-core/ayunis-core/issues/304)) ([1fa410e](https://github.com/ayunis-core/ayunis-core/commit/1fa410e06fabf1d8020f6e17f764491d4cd626cf))
* **AYC-103:** address QA findings for skill templates ([#308](https://github.com/ayunis-core/ayunis-core/issues/308)) ([412cd18](https://github.com/ayunis-core/ayunis-core/commit/412cd186c0290a02cdd9501af6dcc0d689cc23e6))


### Miscellaneous

* **AYC-000:** update chat input placeholder to friendly greeting ([#306](https://github.com/ayunis-core/ayunis-core/issues/306)) ([4052e89](https://github.com/ayunis-core/ayunis-core/commit/4052e892322429c2026582c18b7f6b24dc7807e0))


### CI/CD

* **AYC-000:** speed up deploys with docker cache, build-before-down, and health polling ([#319](https://github.com/ayunis-core/ayunis-core/issues/319)) ([ae8752d](https://github.com/ayunis-core/ayunis-core/commit/ae8752d39efb6dc6e86ffb87d4d662fefbdfc106))

## [1.12.0](https://github.com/ayunis-core/ayunis-core/compare/v1.11.0...v1.12.0) (2026-03-03)


### Features

* add stackit as openai-compatible model provider ([#172](https://github.com/ayunis-core/ayunis-core/issues/172)) ([f4ca17f](https://github.com/ayunis-core/ayunis-core/commit/f4ca17f66f5dfa7a515ce09b8df0d687fd59aafd))
* **AYC-000:** add download-as-image button to chart widgets ([#274](https://github.com/ayunis-core/ayunis-core/issues/274)) ([7eec019](https://github.com/ayunis-core/ayunis-core/commit/7eec019ddd92a2d0017b75df654906a43f0e3ce5))
* **AYC-82:** add description hints for knowledge bases and skills ([#250](https://github.com/ayunis-core/ayunis-core/issues/250)) ([1f82859](https://github.com/ayunis-core/ayunis-core/commit/1f82859217a5e5f376d9caa5d5fd7955452c4f30))
* **AYC-82:** add marketplace integrations ([#171](https://github.com/ayunis-core/ayunis-core/issues/171)) ([074505b](https://github.com/ayunis-core/ayunis-core/commit/074505ba44e9a9314a11ddf4a5f508626f56e2d8))
* **AYC-82:** improve integration tool widget with item component ([#249](https://github.com/ayunis-core/ayunis-core/issues/249)) ([611690d](https://github.com/ayunis-core/ayunis-core/commit/611690dff8a5eb748552e484e8a650643a8fce1b))
* **AYC-93:** remove admin subscription management endpoints and billing UI ([#244](https://github.com/ayunis-core/ayunis-core/issues/244)) ([8a02a14](https://github.com/ayunis-core/ayunis-core/commit/8a02a14844596c345bcfbd825fceed29db943799))
* **AYC-94:** auto-install pre-installed marketplace skills on user creation ([#245](https://github.com/ayunis-core/ayunis-core/issues/245)) ([3822a1f](https://github.com/ayunis-core/ayunis-core/commit/3822a1ff177deaded06b02ae93cb1398b45612db))
* **AYC-95:** add feature toggle system for knowledge bases and skills ([#251](https://github.com/ayunis-core/ayunis-core/issues/251)) ([5e7a881](https://github.com/ayunis-core/ayunis-core/commit/5e7a8811d4f30dac14ff033aa74763bd63908495))
* **AYC-96:** add global user usage backend endpoint ([#262](https://github.com/ayunis-core/ayunis-core/issues/262)) ([a980a5a](https://github.com/ayunis-core/ayunis-core/commit/a980a5a33236951f1fd98f2d2ea8f46df8eb8397))
* **AYC-98:** add URL source UI to knowledge base detail page ([#266](https://github.com/ayunis-core/ayunis-core/issues/266)) ([e679179](https://github.com/ayunis-core/ayunis-core/commit/e679179b7e1d60bb49fa6a91282abccdbee76baf))
* **AYC-99:** add skill knowledge bases frontend UI with toggle card and renamed translations ([#271](https://github.com/ayunis-core/ayunis-core/issues/271)) ([9d00131](https://github.com/ayunis-core/ayunis-core/commit/9d0013133a78852df4ff3f5b59ef00b24b087f79))
* **chats:** hide agent filter dropdown when agents feature is disabled ([#286](https://github.com/ayunis-core/ayunis-core/issues/286)) ([a43a6cf](https://github.com/ayunis-core/ayunis-core/commit/a43a6cf10609f497c6033b80c95ea47101794f74))
* usage based pricing ([#104](https://github.com/ayunis-core/ayunis-core/issues/104)) ([d330604](https://github.com/ayunis-core/ayunis-core/commit/d3306044b5adb9bf9626ffa35496754a8fb9072c))


### Bug Fixes

* **AYC-000:** allow emojis and unicode in skill name validation ([#261](https://github.com/ayunis-core/ayunis-core/issues/261)) ([e9f78ff](https://github.com/ayunis-core/ayunis-core/commit/e9f78ffdb227f92efd8cf08cd73b1e2e53c0b2f0))
* **AYC-000:** change anonymize base port to avoid macOS launchd conflict on 8021 ([#192](https://github.com/ayunis-core/ayunis-core/issues/192)) ([fd3ec49](https://github.com/ayunis-core/ayunis-core/commit/fd3ec49fa5c4a17cf9fd83de1c9139ea2c3ce434))
* **AYC-000:** copy message as rich text for proper formatting in word ([#273](https://github.com/ayunis-core/ayunis-core/issues/273)) ([527a962](https://github.com/ayunis-core/ayunis-core/commit/527a9622e1c3071db05f82f798cb28fa71b4385b))
* **AYC-000:** fail loudly when anonymization service is unavailable in anonymous mode ([#191](https://github.com/ayunis-core/ayunis-core/issues/191)) ([5d6d70c](https://github.com/ayunis-core/ayunis-core/commit/5d6d70cd5b93843d20e58dc637e89657ace516ac))
* **AYC-000:** fix runtime errors in thread/source mappers, remove hardcoded CORS, add backend-debugging skill, remove madge ([#189](https://github.com/ayunis-core/ayunis-core/issues/189)) ([e3ccdb3](https://github.com/ayunis-core/ayunis-core/commit/e3ccdb31de831fb8a2bca40437eae3c201fd112d))
* **AYC-000:** gate skills and internet search by feature toggle instead of deployment type ([#272](https://github.com/ayunis-core/ayunis-core/issues/272)) ([4736218](https://github.com/ayunis-core/ayunis-core/commit/473621800c1950d882d0b25a107ae0cd884aa597))
* **AYC-000:** increase max tokens for anthropic, bedrock, and mistral handlers ([#243](https://github.com/ayunis-core/ayunis-core/issues/243)) ([06143be](https://github.com/ayunis-core/ayunis-core/commit/06143be8e60d859a116cd009e76c5438d38d13ff))
* **AYC-000:** invalidate skill detail query on toggle active and pinned ([#259](https://github.com/ayunis-core/ayunis-core/issues/259)) ([0a9d558](https://github.com/ayunis-core/ayunis-core/commit/0a9d558ab80631f2a518addcc4d8bf6c93e0caf0))
* **AYC-000:** kill orphaned node processes on dev script restart ([#188](https://github.com/ayunis-core/ayunis-core/issues/188)) ([3946638](https://github.com/ayunis-core/ayunis-core/commit/39466388e92bbb7a00220eb10b8aafc0936fad3b))
* **AYC-000:** restore optional chaining on azure streaming chunk delta ([#298](https://github.com/ayunis-core/ayunis-core/issues/298)) ([80d7ac9](https://github.com/ayunis-core/ayunis-core/commit/80d7ac98463fa1747d54c93e9c02fe8f8bb17dd0))
* **AYC-000:** restore optional chaining on tooltip config lookup ([#296](https://github.com/ayunis-core/ayunis-core/issues/296)) ([f22a836](https://github.com/ayunis-core/ayunis-core/commit/f22a836db0ec6b3d675960a1c1bf29642702179c))
* **AYC-000:** scope chart download to chart area only ([#297](https://github.com/ayunis-core/ayunis-core/issues/297)) ([8c1fbb0](https://github.com/ayunis-core/ayunis-core/commit/8c1fbb02bb1331c8f88c7bfe306ea40eca28c868))
* **AYC-000:** update stale port 8001 references to 8002 for anonymize service ([#198](https://github.com/ayunis-core/ayunis-core/issues/198)) ([b378807](https://github.com/ayunis-core/ayunis-core/commit/b378807754681f85535986f391c428c38ffb31b5))
* **AYC-000:** use StringValue type for jwt expiresIn config ([#258](https://github.com/ayunis-core/ayunis-core/issues/258)) ([a3e4047](https://github.com/ayunis-core/ayunis-core/commit/a3e404785e810e2ae9f59a058fb9fca7202d8658))
* **AYC-82:** return user context from beforeLoad instead of mutating ([#248](https://github.com/ayunis-core/ayunis-core/issues/248)) ([c27ba38](https://github.com/ayunis-core/ayunis-core/commit/c27ba38cb8897e608f0300398c4d712a6957505c))
* **AYC-90:** add access control and duplicate handling to skill activation ([#225](https://github.com/ayunis-core/ayunis-core/issues/225)) ([227152d](https://github.com/ayunis-core/ayunis-core/commit/227152ddadefaed92646735b9fd5b1bbfffd989a))
* **AYC-90:** fix infinite retry loop, stale pendingSkillId, and skill name desync ([#228](https://github.com/ayunis-core/ayunis-core/issues/228)) ([6aa1c3a](https://github.com/ayunis-core/ayunis-core/commit/6aa1c3abcb3d81dad16964ab827fda742ce72ed0))
* **AYC-90:** resolve isShared in extracted controllers and parallelize toggleActive ([#221](https://github.com/ayunis-core/ayunis-core/issues/221)) ([84bfaf8](https://github.com/ayunis-core/ayunis-core/commit/84bfaf8ad018591d434515dd8bf1805f16fa8e81))
* **AYC-90:** use RETURNING clause in toggleSkillPinned to eliminate TOCTOU gap ([#220](https://github.com/ayunis-core/ayunis-core/issues/220)) ([84d0f82](https://github.com/ayunis-core/ayunis-core/commit/84d0f82167490324b052efa111f0ebe9ce550646))
* **AYC-92:** add i18n translations for knowledge base tool call displays ([#246](https://github.com/ayunis-core/ayunis-core/issues/246)) ([c084c84](https://github.com/ayunis-core/ayunis-core/commit/c084c84a1c4dd8ed5b5704de800f5d1b7cbd2dd8))
* **AYC-95:** wire up pinned skills below chat input on new chat page ([#252](https://github.com/ayunis-core/ayunis-core/issues/252)) ([a1af108](https://github.com/ayunis-core/ayunis-core/commit/a1af10887cf82984afd500fc6511cd1a5a233688))
* support git worktrees in pre-commit hook ([#177](https://github.com/ayunis-core/ayunis-core/issues/177)) ([9ab139e](https://github.com/ayunis-core/ayunis-core/commit/9ab139e195983b3f95ad8e204ada19325fc0ed12))
* translate user role to 'Benutzer' in German admin pages ([#285](https://github.com/ayunis-core/ayunis-core/issues/285)) ([3f4c881](https://github.com/ayunis-core/ayunis-core/commit/3f4c88118dee7a1fee8b4cbf23f467fe3b6440ff))
* use 'Chat' instead of 'Thread' in chat page translations ([#284](https://github.com/ayunis-core/ayunis-core/issues/284)) ([30c5bd2](https://github.com/ayunis-core/ayunis-core/commit/30c5bd287a041ae0f94536f807a997c1a18e7c2f))


### Performance Improvements

* **AYC-000:** optimize backend test performance in CI ([#231](https://github.com/ayunis-core/ayunis-core/issues/231)) ([f4a1b2a](https://github.com/ayunis-core/ayunis-core/commit/f4a1b2a9637423945d5569c6065d1444ac5228ef))


### Code Refactoring

* **AYC-000:** deduplicate frontend components into shared widgets ([#201](https://github.com/ayunis-core/ayunis-core/issues/201)) ([05e5966](https://github.com/ayunis-core/ayunis-core/commit/05e5966f1aebd15f32994f4643ab11f8111a3d6a))
* **AYC-000:** reduce cognitive complexity in create-invite use case ([#194](https://github.com/ayunis-core/ayunis-core/issues/194)) ([01d57a0](https://github.com/ayunis-core/ayunis-core/commit/01d57a027b1160a5e0e0711053f7745315300f60))
* **AYC-000:** simplify null check with optional chaining in update-team use case ([#193](https://github.com/ayunis-core/ayunis-core/issues/193)) ([d9a9962](https://github.com/ayunis-core/ayunis-core/commit/d9a9962336769ae69ffb8727b07f27b57458c2f9))
* update UI components for better structure and styling ([#294](https://github.com/ayunis-core/ayunis-core/issues/294)) ([f01b458](https://github.com/ayunis-core/ayunis-core/commit/f01b45838ce2484aaef283aebe87bfc1169ac674))


### Documentation

* **AYC-000:** fix new-module skill inaccuracies ([#186](https://github.com/ayunis-core/ayunis-core/issues/186)) ([b6d1ba7](https://github.com/ayunis-core/ayunis-core/commit/b6d1ba71cd59c1fe51a0fef936c1ed5114698fba))


### Miscellaneous

* **AYC-000:** add browser-verify claude skill ([#235](https://github.com/ayunis-core/ayunis-core/issues/235)) ([6eb0345](https://github.com/ayunis-core/ayunis-core/commit/6eb0345a99198872c7a085785cdd6227b049ff84))
* **AYC-000:** add coverage thresholds and new-module/new-page skills ([#185](https://github.com/ayunis-core/ayunis-core/issues/185)) ([d486af0](https://github.com/ayunis-core/ayunis-core/commit/d486af0b8bc4235b0aee5636cf005a859a0cd83a))
* **AYC-000:** add file size check script and root quality tools ([#182](https://github.com/ayunis-core/ayunis-core/issues/182)) ([492b688](https://github.com/ayunis-core/ayunis-core/commit/492b688b3c830d1488c95396466006ee0c7f276c))
* **AYC-000:** add file size, madge, and markdownlint checks to pre-commit hook ([#183](https://github.com/ayunis-core/ayunis-core/issues/183)) ([6b9676e](https://github.com/ayunis-core/ayunis-core/commit/6b9676ecb70046941465c919c01598323e2458c3))
* **AYC-000:** add frontend BUGBOT.md to enforce Ayunis UI library usage ([#260](https://github.com/ayunis-core/ayunis-core/issues/260)) ([eff8807](https://github.com/ayunis-core/ayunis-core/commit/eff8807ca0e291db47b72cc8fa3eb6fe71c1b630))
* **AYC-000:** add wip prefix for changelog-excluded PRs ([#187](https://github.com/ayunis-core/ayunis-core/issues/187)) ([4c60eff](https://github.com/ayunis-core/ayunis-core/commit/4c60eff879276fac7f3c0746872b3ed6ec2aabd5))
* **AYC-000:** enable strict typescript on backend ([#181](https://github.com/ayunis-core/ayunis-core/issues/181)) ([eada9df](https://github.com/ayunis-core/ayunis-core/commit/eada9df1c00ce2bc31fc0116cc847af4f9a8547e))
* **AYC-000:** install eslint plugins, fix backend any occurrences, and consolidate error handling ([#178](https://github.com/ayunis-core/ayunis-core/issues/178)) ([b57ce58](https://github.com/ayunis-core/ayunis-core/commit/b57ce580aa6f04a72df51570573c12d6526d128f))
* **AYC-000:** move agent skills and docs to ayunis-ai, symlink back ([#257](https://github.com/ayunis-core/ayunis-core/issues/257)) ([e7b35c5](https://github.com/ayunis-core/ayunis-core/commit/e7b35c50ab00ce34419228bbca1e639250aa63b5))
* **AYC-000:** refactor seed scripts with proper fixtures and embedding model support ([#236](https://github.com/ayunis-core/ayunis-core/issues/236)) ([06547d2](https://github.com/ayunis-core/ayunis-core/commit/06547d2aa86d40c092aa096f317bd71f5bbd231d))
* **AYC-000:** remove e2e UI test package and all references ([#203](https://github.com/ayunis-core/ayunis-core/issues/203)) ([6bb1e89](https://github.com/ayunis-core/ayunis-core/commit/6bb1e8982fb4d259ad390e49405f0c8f7d097c7c))
* **AYC-000:** remove langfuse dependency and all tracing code ([#190](https://github.com/ayunis-core/ayunis-core/issues/190)) ([aa098bb](https://github.com/ayunis-core/ayunis-core/commit/aa098bb5be9912a06d19b5ca6cb4f921b8e34d30))
* **AYC-000:** tighten backend eslint config with sonarjs and stricter rules ([#179](https://github.com/ayunis-core/ayunis-core/issues/179)) ([b61f8ad](https://github.com/ayunis-core/ayunis-core/commit/b61f8ad64924265493d807adc3796fe697f18a58))
* **AYC-000:** tighten frontend eslint config with sonarjs, unused-imports, and stricter rules ([#180](https://github.com/ayunis-core/ayunis-core/issues/180)) ([c4b77bf](https://github.com/ayunis-core/ayunis-core/commit/c4b77bf767e2a39a3848b6a0eca514d279c7ed60))
* **AYC-000:** upgrade dotenv to v17 and override fast-xml-parser to fix critical CVE ([#202](https://github.com/ayunis-core/ayunis-core/issues/202)) ([9f418c6](https://github.com/ayunis-core/ayunis-core/commit/9f418c6992c7a4c23e793be4931633af9f7c3bbf))
* **deps-actions:** bump actions/checkout from 4 to 6 ([#137](https://github.com/ayunis-core/ayunis-core/issues/137)) ([0d6c6d1](https://github.com/ayunis-core/ayunis-core/commit/0d6c6d1884c4d59f9fb8910ef324e63d2ffb1ebd))
* **deps-backend:** bump jest from 29.7.0 to 30.2.0 in /ayunis-core-backend in the testing group ([#157](https://github.com/ayunis-core/ayunis-core/issues/157)) ([d5a6f6c](https://github.com/ayunis-core/ayunis-core/commit/d5a6f6c14bd88be16e97aabd79f4e9ca6babfe0f))
* replace Docker-based dev setup with native backend ([#176](https://github.com/ayunis-core/ayunis-core/issues/176)) ([bfd88d7](https://github.com/ayunis-core/ayunis-core/commit/bfd88d73ea042a3645544810211a8e25f087c1ce))


### CI/CD

* add jscpd ([#174](https://github.com/ayunis-core/ayunis-core/issues/174)) ([a0f8677](https://github.com/ayunis-core/ayunis-core/commit/a0f86770e93aa1f087345f4589d30bd2507a7738))
* **AYC-000:** add circular-deps, dead-code, security-audit, and api-schema-drift workflows ([#184](https://github.com/ayunis-core/ayunis-core/issues/184)) ([2e2eba7](https://github.com/ayunis-core/ayunis-core/commit/2e2eba7983d0977abdb4be2c66e6b323c6284a8d))
* **AYC-000:** add frontend build workflow ([#200](https://github.com/ayunis-core/ayunis-core/issues/200)) ([e37a6bc](https://github.com/ayunis-core/ayunis-core/commit/e37a6bce805fdd2c30bf27ae256da4446c9f3d16))
* **AYC-000:** add PR metrics workflow ([#199](https://github.com/ayunis-core/ayunis-core/issues/199)) ([f4fbb04](https://github.com/ayunis-core/ayunis-core/commit/f4fbb04ac52e3f2f23ca7fc925bf8643c3e87531))

## [1.11.0](https://github.com/ayunis-core/ayunis-core/compare/v1.10.0...v1.11.0) (2026-02-18)


### Features

* add sharing for skills & marketplace install ([#130](https://github.com/ayunis-core/ayunis-core/issues/130)) ([6c5cdee](https://github.com/ayunis-core/ayunis-core/commit/6c5cdeebe8f41565bc5ba701d038352ae7dedb73))
* allow personal system prompt ([#126](https://github.com/ayunis-core/ayunis-core/issues/126)) ([a79b19b](https://github.com/ayunis-core/ayunis-core/commit/a79b19b2b554688e64e4f796d3e18d7e18638a3f))


### Bug Fixes

* add skill create modal translations ([#170](https://github.com/ayunis-core/ayunis-core/issues/170)) ([42e6395](https://github.com/ayunis-core/ayunis-core/commit/42e6395a883937ffcc5ea05a1481df14b83f611f))
* adjust system prompt label translation ([9ba5049](https://github.com/ayunis-core/ayunis-core/commit/9ba5049fbd591f90a0c8808744c00937a986489d))


### Code Refactoring

* extract skill activation into separate entity ([#129](https://github.com/ayunis-core/ayunis-core/issues/129)) ([4c60cf4](https://github.com/ayunis-core/ayunis-core/commit/4c60cf434222731583cc5438acf79f6f6d8dd525))


### Miscellaneous

* add Dependabot for automated dependency updates ([#132](https://github.com/ayunis-core/ayunis-core/issues/132)) ([14b7be2](https://github.com/ayunis-core/ayunis-core/commit/14b7be293ff7d161969d9ff34213332e0696762f))
* add dependency-cruiser for architecture enforcement ([#131](https://github.com/ayunis-core/ayunis-core/issues/131)) ([727d9f5](https://github.com/ayunis-core/ayunis-core/commit/727d9f51813a48f1b83146130b6820f830b9c9ee))
* add Docker logging rotation, resource limits, and Dozzle ([#128](https://github.com/ayunis-core/ayunis-core/issues/128)) ([1b553b1](https://github.com/ayunis-core/ayunis-core/commit/1b553b1d2c9d3a7866bca42916d4a52e8963147d))
* **deps-actions:** bump actions/setup-node from 4 to 6 ([#134](https://github.com/ayunis-core/ayunis-core/issues/134)) ([cd15db9](https://github.com/ayunis-core/ayunis-core/commit/cd15db9fd6bfb5b94dde190c96fa7f5730047111))
* **deps-actions:** bump actions/upload-artifact from 4 to 6 ([#141](https://github.com/ayunis-core/ayunis-core/issues/141)) ([bafc291](https://github.com/ayunis-core/ayunis-core/commit/bafc291490fd0ff43f2cba813f140101dff0fdf9))
* **deps-actions:** bump appleboy/ssh-action from 1.2.0 to 1.2.5 ([#139](https://github.com/ayunis-core/ayunis-core/issues/139)) ([319203c](https://github.com/ayunis-core/ayunis-core/commit/319203c13a5b66d4a36e49592f9619f7fc59a6c4))
* **deps-actions:** bump tj-actions/changed-files from 44 to 47 ([#136](https://github.com/ayunis-core/ayunis-core/issues/136)) ([48a29f5](https://github.com/ayunis-core/ayunis-core/commit/48a29f5fbea0905d2dc73acc525ff7a57b15ec34))
* **deps-anonymize:** bump presidio-analyzer in /ayunis-core-anonymize ([#142](https://github.com/ayunis-core/ayunis-core/issues/142)) ([9f288c1](https://github.com/ayunis-core/ayunis-core/commit/9f288c1cc7e7509437620ef018a446b798851eea))
* **deps-anonymize:** bump pydantic in /ayunis-core-anonymize ([#145](https://github.com/ayunis-core/ayunis-core/issues/145)) ([8b36df5](https://github.com/ayunis-core/ayunis-core/commit/8b36df5f507b537b1f28cd3c8b6e80e18deca5d7))
* **deps-backend:** bump @google/genai in /ayunis-core-backend ([#160](https://github.com/ayunis-core/ayunis-core/issues/160)) ([bc6b9a7](https://github.com/ayunis-core/ayunis-core/commit/bc6b9a741c386e2f038437f67cc8daf893383f10))
* **deps-backend:** bump @mistralai/mistralai in /ayunis-core-backend ([#162](https://github.com/ayunis-core/ayunis-core/issues/162)) ([dc9de47](https://github.com/ayunis-core/ayunis-core/commit/dc9de477debf3d72d886a328941f3522339a5210))
* **deps-backend:** bump eslint-plugin-prettier in /ayunis-core-backend ([#164](https://github.com/ayunis-core/ayunis-core/issues/164)) ([6829ed2](https://github.com/ayunis-core/ayunis-core/commit/6829ed28af9986f0c049b6ed9e5cb333e156a23b))
* **deps-backend:** bump ollama in /ayunis-core-backend ([#168](https://github.com/ayunis-core/ayunis-core/issues/168)) ([3a719e6](https://github.com/ayunis-core/ayunis-core/commit/3a719e674ea06568db9677988c7bf8b0feaf598e))
* **deps-backend:** bump pg in /ayunis-core-backend ([#167](https://github.com/ayunis-core/ayunis-core/issues/167)) ([ad32367](https://github.com/ayunis-core/ayunis-core/commit/ad3236733e024ace87feecfb529adc19c2e53e5f))
* **deps-docker:** bump cypress/included in /ayunis-core-e2e-ui-tests ([#133](https://github.com/ayunis-core/ayunis-core/issues/133)) ([94aba37](https://github.com/ayunis-core/ayunis-core/commit/94aba370c3dce7f45408f9b9ace67eab63cdd09b))
* **deps-e2e:** bump cypress in /ayunis-core-e2e-ui-tests ([#143](https://github.com/ayunis-core/ayunis-core/issues/143)) ([24160cc](https://github.com/ayunis-core/ayunis-core/commit/24160cc10daa3959d8aebf5d042db52060852b66))
* **deps-e2e:** bump globals in /ayunis-core-e2e-ui-tests ([#149](https://github.com/ayunis-core/ayunis-core/issues/149)) ([407bb0f](https://github.com/ayunis-core/ayunis-core/commit/407bb0fd890094520968eb4f3d23e7ca2216c326))
* **deps-e2e:** bump jiti in /ayunis-core-e2e-ui-tests ([#140](https://github.com/ayunis-core/ayunis-core/issues/140)) ([c9b01ea](https://github.com/ayunis-core/ayunis-core/commit/c9b01ea5a90289d7304ff719bdd8272a475e863e))
* **deps-e2e:** bump prettier in /ayunis-core-e2e-ui-tests ([#144](https://github.com/ayunis-core/ayunis-core/issues/144)) ([fa9bf0c](https://github.com/ayunis-core/ayunis-core/commit/fa9bf0c82c8827c750b9298bba8354adf309b030))
* **deps-e2e:** bump typescript in /ayunis-core-e2e-ui-tests ([#147](https://github.com/ayunis-core/ayunis-core/issues/147)) ([d6132c8](https://github.com/ayunis-core/ayunis-core/commit/d6132c81d3451b47fbf1865bf0e46b9456f0e8ce))
* **deps-frontend:** bump @tailwindcss/typography ([#156](https://github.com/ayunis-core/ayunis-core/issues/156)) ([9ad2b2b](https://github.com/ayunis-core/ayunis-core/commit/9ad2b2b32ddf9ab78f878a0ea278399bc3eff04b))
* **deps-frontend:** bump i18next in /ayunis-core-frontend ([#163](https://github.com/ayunis-core/ayunis-core/issues/163)) ([5a4a566](https://github.com/ayunis-core/ayunis-core/commit/5a4a56606f6537465e427e696d9e394efdd578df))
* **deps-frontend:** bump react-day-picker in /ayunis-core-frontend ([#161](https://github.com/ayunis-core/ayunis-core/issues/161)) ([ebb1a64](https://github.com/ayunis-core/ayunis-core/commit/ebb1a6460f9d8b1afc43723b96c67d0fb8c29f67))
* **deps-frontend:** bump typescript in /ayunis-core-frontend ([#158](https://github.com/ayunis-core/ayunis-core/issues/158)) ([9ca5f83](https://github.com/ayunis-core/ayunis-core/commit/9ca5f836ada5301d3e62bb0787e430e4c4140493))

## [1.10.0](https://github.com/ayunis-core/ayunis-core/compare/v1.9.0...v1.10.0) (2026-02-13)


### Features

* add role column to super-admin org detail users table ([#119](https://github.com/ayunis-core/ayunis-core/issues/119)) ([96fe58f](https://github.com/ayunis-core/ayunis-core/commit/96fe58f42c5340e4a71f7dfd3e3f4534b876e7a1))
* add skills ([#124](https://github.com/ayunis-core/ayunis-core/issues/124)) ([2883323](https://github.com/ayunis-core/ayunis-core/commit/2883323eab30b12c6676f00503c241ca03c93f9e))
* disable skill tools and prompt hints for cloud instances ([#125](https://github.com/ayunis-core/ayunis-core/issues/125)) ([6d21613](https://github.com/ayunis-core/ayunis-core/commit/6d21613ce88bf7b709530f8bfeb38c4b03a96846))
* improve usage display ([#122](https://github.com/ayunis-core/ayunis-core/issues/122)) ([bdd6cd0](https://github.com/ayunis-core/ayunis-core/commit/bdd6cd0f5141197fbdb1f1500f938d07d714b79c))


### Bug Fixes

* improve chat input accessibility ([#121](https://github.com/ayunis-core/ayunis-core/issues/121)) ([35d7d9e](https://github.com/ayunis-core/ayunis-core/commit/35d7d9ec419d09d4ce2274533d8246b66fe6ad77))


### Miscellaneous

* add migration AI skill ([#123](https://github.com/ayunis-core/ayunis-core/issues/123)) ([acf0692](https://github.com/ayunis-core/ayunis-core/commit/acf0692edfb67f0199576cf2314d729404113648))
* add scripts for db backup ([#118](https://github.com/ayunis-core/ayunis-core/issues/118)) ([e27c180](https://github.com/ayunis-core/ayunis-core/commit/e27c180fecc5e381f3f741d2e54ad86a565f5427))

## [1.9.0](https://github.com/ayunis-core/ayunis-core/compare/v1.8.0...v1.9.0) (2026-02-10)


### Features

* install agent from marketplace ([#116](https://github.com/ayunis-core/ayunis-core/issues/116)) ([a7bddb5](https://github.com/ayunis-core/ayunis-core/commit/a7bddb55da4954679cf719c7de28401c0116bf7f))


### Bug Fixes

* **AYC-51:** fix tool schema validation ([#117](https://github.com/ayunis-core/ayunis-core/issues/117)) ([a0a8e34](https://github.com/ayunis-core/ayunis-core/commit/a0a8e34d39c794decbae04c18f3091be34012e6a))


### Miscellaneous

* add dev skills ([#114](https://github.com/ayunis-core/ayunis-core/issues/114)) ([45c5d1a](https://github.com/ayunis-core/ayunis-core/commit/45c5d1a7e6d61f582dd96bce59f9c79a1a3dde04))

## [1.8.0](https://github.com/ayunis-core/ayunis-core/compare/v1.7.0...v1.8.0) (2026-02-09)


### Features

* resend expired invites ([#112](https://github.com/ayunis-core/ayunis-core/issues/112)) ([b22324a](https://github.com/ayunis-core/ayunis-core/commit/b22324af0995e6a2435b4e68940f589b95ffeb9f))


### Bug Fixes

* invalidate router cache when agent model is updated ([#109](https://github.com/ayunis-core/ayunis-core/issues/109)) ([446394d](https://github.com/ayunis-core/ayunis-core/commit/446394d8d5512d361d3af298dc6cc7a98339554d))
* make tooltip for anonymous mode shorter ([#111](https://github.com/ayunis-core/ayunis-core/issues/111)) ([74c0bed](https://github.com/ayunis-core/ayunis-core/commit/74c0bedfd3eeccff53fe4ee5cc53017a06972c41))


### Miscellaneous

* add pyramid summaries and improve AGENTS.md ([#113](https://github.com/ayunis-core/ayunis-core/issues/113)) ([1580177](https://github.com/ayunis-core/ayunis-core/commit/158017767def22488e187a8c428ad1a96bb7044e))

## [1.7.0](https://github.com/ayunis-core/ayunis-core/compare/v1.6.0...v1.7.0) (2026-02-04)


### Features

* show funny loading indicator until first assistant message ([#106](https://github.com/ayunis-core/ayunis-core/issues/106)) ([936b1d2](https://github.com/ayunis-core/ayunis-core/commit/936b1d2a2edc29b2f507566b2e3e3c1481767bb3))


### Bug Fixes

* group agents in chats filter ([#105](https://github.com/ayunis-core/ayunis-core/issues/105)) ([3cacac0](https://github.com/ayunis-core/ayunis-core/commit/3cacac0278587d48014d3d616b5975f411c8972a))


### Code Refactoring

* update LongChatWarning component and add Alert component ([#100](https://github.com/ayunis-core/ayunis-core/issues/100)) ([cc24d27](https://github.com/ayunis-core/ayunis-core/commit/cc24d2721159da40c66bfe4baeacd70bc3b484a0))

## [1.6.0](https://github.com/ayunis-core/ayunis-core/compare/v1.5.0...v1.6.0) (2026-02-03)


### Features

* add voice dictation ([#102](https://github.com/ayunis-core/ayunis-core/issues/102)) ([75a5f9c](https://github.com/ayunis-core/ayunis-core/commit/75a5f9c9f1ec80a6eb6c08f713cad4e8a9180c43))
* integrate new release notes widget ([60a6f5c](https://github.com/ayunis-core/ayunis-core/commit/60a6f5c56368e01f9f8113c61dc0918755170800))


### Bug Fixes

* improve user selection for teams ([#97](https://github.com/ayunis-core/ayunis-core/issues/97)) ([7a99e66](https://github.com/ayunis-core/ayunis-core/commit/7a99e66e2c24093fa674efca370584c3cd8bf764))
* invalidate agents cache when team membership changes ([#96](https://github.com/ayunis-core/ayunis-core/issues/96)) ([81da345](https://github.com/ayunis-core/ayunis-core/commit/81da345190d103e184684263df47532ebbf6138a))
* remove client directive AYC-000 ([#99](https://github.com/ayunis-core/ayunis-core/issues/99)) ([50e5d32](https://github.com/ayunis-core/ayunis-core/commit/50e5d325a4c51b334caa98b843e61f98f0d75fe1))


### CI/CD

* clean up after deploy ([#103](https://github.com/ayunis-core/ayunis-core/issues/103)) ([9aae6ab](https://github.com/ayunis-core/ayunis-core/commit/9aae6ab1aefa64743d1992ad8502817160b393fe))

## [1.5.0](https://github.com/ayunis-core/ayunis-core/compare/v1.4.0...v1.5.0) (2026-01-30)


### Features

* add gemini provider and handlers AYC-74 ([#92](https://github.com/ayunis-core/ayunis-core/issues/92)) ([25b4066](https://github.com/ayunis-core/ayunis-core/commit/25b4066c897b7fc44981691958c0adf8882c5865))

## [1.4.0](https://github.com/ayunis-core/ayunis-core/compare/v1.3.1...v1.4.0) (2026-01-29)


### Features

* add total user count to user table ([#94](https://github.com/ayunis-core/ayunis-core/issues/94)) ([1f45e8b](https://github.com/ayunis-core/ayunis-core/commit/1f45e8b84b470d526067e0ba5031485cefcb1469))


### Bug Fixes

* remove user from table on deletion ([#91](https://github.com/ayunis-core/ayunis-core/issues/91)) ([43af864](https://github.com/ayunis-core/ayunis-core/commit/43af864e126c2aa487e0cf303664498da0712925))


### CI/CD

* trigger docs update after deploy ([#87](https://github.com/ayunis-core/ayunis-core/issues/87)) ([044c246](https://github.com/ayunis-core/ayunis-core/commit/044c246500155b5fbe94b257b8a9a533fdf795d7))

## [1.3.1](https://github.com/ayunis-core/ayunis-core/compare/v1.3.0...v1.3.1) (2026-01-26)


### Bug Fixes

* improve help texts when password reset link expired ([#84](https://github.com/ayunis-core/ayunis-core/issues/84)) ([53f4e5f](https://github.com/ayunis-core/ayunis-core/commit/53f4e5ff6086233c32b77204529acd33d163a913))

## [1.3.0](https://github.com/ayunis-core/ayunis-core/compare/v1.2.0...v1.3.0) (2026-01-26)


### Features

* use mistral document ai for pdf parsind AYC-000 ([#81](https://github.com/ayunis-core/ayunis-core/issues/81)) ([1e9ec16](https://github.com/ayunis-core/ayunis-core/commit/1e9ec16f191126a7ae33120aae0b13c17409c308))


### CI/CD

* improve deployment slack message ([#82](https://github.com/ayunis-core/ayunis-core/issues/82)) ([757af45](https://github.com/ayunis-core/ayunis-core/commit/757af45b64bc228c3d2e08e26af856f214e9df8f))

## [1.2.0](https://github.com/ayunis-core/ayunis-core/compare/v1.1.0...v1.2.0) (2026-01-23)


### Features

* Add disclaimer about AI accuracy and fact checking to chat page ([#76](https://github.com/ayunis-core/ayunis-core/issues/76)) ([1c4ecd9](https://github.com/ayunis-core/ayunis-core/commit/1c4ecd9c57a254ec0720aafbf5cfcfb39a85e7dd))
* group agents in chat input ([#77](https://github.com/ayunis-core/ayunis-core/issues/77)) ([9aefbb8](https://github.com/ayunis-core/ayunis-core/commit/9aefbb828e9817dce053c26e4ea3005e31f160b4))
* introduce 'teams' and make agents sharable to teams AYC-55 ([#27](https://github.com/ayunis-core/ayunis-core/issues/27)) ([b985aec](https://github.com/ayunis-core/ayunis-core/commit/b985aecf2b94931747fcb7d5a38b8c6a9a0eeec9))


### Miscellaneous

* remove unused folders AYC-000 ([#73](https://github.com/ayunis-core/ayunis-core/issues/73)) ([2369369](https://github.com/ayunis-core/ayunis-core/commit/236936947df481a6e308b4af6bd036a39e6f979e))

## [1.1.0](https://github.com/ayunis-core/ayunis-core/compare/v1.0.0...v1.1.0) (2026-01-19)


### Features

* add agent knowledge base ([1b20c05](https://github.com/ayunis-core/ayunis-core/commit/1b20c05cf4ad6849eab4680b3169a3658c0a6d42))
* add agents ([fff7a50](https://github.com/ayunis-core/ayunis-core/commit/fff7a50ed1530495ffcdb99d5053719e8d11ef3e))
* add async context for userId and orgId and simplify use cases ([7e20549](https://github.com/ayunis-core/ayunis-core/commit/7e20549fc0b2f9d49d8060b895ef56f1c81e76b7))
* add aws bedrock ([#46](https://github.com/ayunis-core/ayunis-core/issues/46)) AYC-63 ([79ccf46](https://github.com/ayunis-core/ayunis-core/commit/79ccf46233c7c9c2a516a9409dd8ab5725b93db9))
* add ayunis model provider ([c7854b3](https://github.com/ayunis-core/ayunis-core/commit/c7854b3b749aff91a1dc41909be6ef3d5e76da5b))
* add better error handling AYC-000 ([#32](https://github.com/ayunis-core/ayunis-core/issues/32)) ([cd9f388](https://github.com/ayunis-core/ayunis-core/commit/cd9f3885b5d857dbf230b047bcfcc3eb7bd8ed96))
* add branding assets ([8cfc5dc](https://github.com/ayunis-core/ayunis-core/commit/8cfc5dc77812abae76914a35642ea8c56a16cddb))
* add bugbot policies AYC-000 ([f71a483](https://github.com/ayunis-core/ayunis-core/commit/f71a483b656f61e2b28e38122c2806cc79ec38c1))
* add chart tools (bar, line, pie) and make them always available. ([f2f3ff9](https://github.com/ayunis-core/ayunis-core/commit/f2f3ff9370e7177c41a5be9534e6bae833c3c0ef))
* add chat input help AYC-52 ([7c2cbb8](https://github.com/ayunis-core/ayunis-core/commit/7c2cbb8e4c27b933e4ed5d8c87d3d29d5b69ac38))
* add chat search AYC-60 ([#36](https://github.com/ayunis-core/ayunis-core/issues/36)) ([0f9b6c5](https://github.com/ayunis-core/ayunis-core/commit/0f9b6c5b8e92d0ea97e6c8d81dcbc8a89db5a10d))
* add clarifying comment to child chunk record ([be07519](https://github.com/ayunis-core/ayunis-core/commit/be07519bf5c12f19a87d0838289847dc64f945ca))
* add code exec micro service ([7efda05](https://github.com/ayunis-core/ayunis-core/commit/7efda058ef2b0f847cb15321510282b9fb11e82e))
* add consent mode script to gtm ([26f8984](https://github.com/ayunis-core/ayunis-core/commit/26f898499a8d89c700e7fc00a8b6a2fcf266b6c1))
* add Create Calendar Event tool and integrate with chat interface ([e61f65b](https://github.com/ayunis-core/ayunis-core/commit/e61f65b167b5abf9d1cb27d3741518162550adbe))
* add debugging logs for stage ([acc6431](https://github.com/ayunis-core/ayunis-core/commit/acc64313527338977f84a85042bbbbb3c43ea5fa))
* add docling as file retriever AYC-34 ([#29](https://github.com/ayunis-core/ayunis-core/issues/29)) ([ded8356](https://github.com/ayunis-core/ayunis-core/commit/ded8356755d5d1066a8815760279ef55d00cd143))
* add email provider blacklist ([c43675d](https://github.com/ayunis-core/ayunis-core/commit/c43675dddc70742e25b14d3444590deb386077f6))
* add email sending widget ([5b1001c](https://github.com/ayunis-core/ayunis-core/commit/5b1001c532680890512a9105dd56ee65cdfe5294))
* add embedding models alongside language models ([d426353](https://github.com/ayunis-core/ayunis-core/commit/d4263535d37ce6993832d8b6fd3703b4ae65bb7e))
* add embedding support for ollama ([f471813](https://github.com/ayunis-core/ayunis-core/commit/f471813b2a4fee3b0253ef26038f9fb1746f47dc))
* Add error boundary and DOM patch for browser extension conflicts AYC-000 ([2dee90a](https://github.com/ayunis-core/ayunis-core/commit/2dee90a2eccf69ceaa053854cde8461b7473a6a5))
* add error screen for email confirm ([9e33f73](https://github.com/ayunis-core/ayunis-core/commit/9e33f730eb848a1c86c78b6574a6e9d1adecacb1))
* add error screen for invites ([e9c0611](https://github.com/ayunis-core/ayunis-core/commit/e9c061189bf04a849fee8f35d31a8b11d6701450))
* add excel file upload ([#31](https://github.com/ayunis-core/ayunis-core/issues/31)) ([ceca98d](https://github.com/ayunis-core/ayunis-core/commit/ceca98df91e1fec0ec796b37c766d705377388de))
* add favicon ([28cbc73](https://github.com/ayunis-core/ayunis-core/commit/28cbc734de09bbea526abe207adb724b1686ebaa))
* add flags and region-based sorting to user default model picker ([#64](https://github.com/ayunis-core/ayunis-core/issues/64)) ([9297262](https://github.com/ayunis-core/ayunis-core/commit/92972621a02436523253e2d7aef774ce915e655b))
* add full text to source ([e7021ac](https://github.com/ayunis-core/ayunis-core/commit/e7021ac0ad1463e3321324ec40302c2ff259dade))
* add gradient asset ([182e127](https://github.com/ayunis-core/ayunis-core/commit/182e127176fb65238fc1b1ea7f17800fc8333528))
* add gtm ([3354a5d](https://github.com/ayunis-core/ayunis-core/commit/3354a5d99727bf2a95b6f3daee0a92ffe1281cdb))
* add heartbeat to SSE to prevent disconnects ([731faa8](https://github.com/ayunis-core/ayunis-core/commit/731faa87ab53148ed6163dbf6ecb5c81b9dd229a))
* Add hint about dimensions ([059f485](https://github.com/ayunis-core/ayunis-core/commit/059f4850ed67980b5363d8aab2238303bb835a78))
* add internet search ([63aa7e0](https://github.com/ayunis-core/ayunis-core/commit/63aa7e04b93c8792593366e56bfcf1489258ac64))
* add invitation emails ([1551824](https://github.com/ayunis-core/ayunis-core/commit/1551824923a75b5976a0acbe1c6b4c09b4c6929f))
* add inxmail ([2b54d31](https://github.com/ayunis-core/ayunis-core/commit/2b54d31f8520af22e560fcbcfc16d47f54814001))
* add legal acceptance tracking ([351c440](https://github.com/ayunis-core/ayunis-core/commit/351c440ac3d506c5edffcf841069a9ece2d89389))
* add legal links to registration ([a92f9bb](https://github.com/ayunis-core/ayunis-core/commit/a92f9bb3c26085d798ade551b174c120e6c8ab07))
* add legal mcp server as predefined MCP AYC-43 ([56441a9](https://github.com/ayunis-core/ayunis-core/commit/56441a9b881e39729a749f0c5bbd3facbe8c9ca6))
* add loading state to widgets ([13dfb55](https://github.com/ayunis-core/ayunis-core/commit/13dfb5571364e40073da75c1ee1249ef37986400))
* add marketing consent ([f5cb624](https://github.com/ayunis-core/ayunis-core/commit/f5cb6244c672d9c7e9fcaaacfa84adf54c99060d))
* add mock inference response handlers ([b795a67](https://github.com/ayunis-core/ayunis-core/commit/b795a6776defca25ed0dec179edd110e3b966965))
* add model management to super admin, fix bugs ([fc9017d](https://github.com/ayunis-core/ayunis-core/commit/fc9017da24f0bd7ff0f90f04801d3065f2c060df))
* add ollama support ([ff28b0d](https://github.com/ayunis-core/ayunis-core/commit/ff28b0d82328659ba0f9135244667153e8d7a0d3))
* add password reset ([5c9c529](https://github.com/ayunis-core/ayunis-core/commit/5c9c5292654d6bd3f38d546482284bfdb5124b8a))
* add pdf parse as file retriever fallback ([b88278f](https://github.com/ayunis-core/ayunis-core/commit/b88278f5862837ff554593ae37f0d1d37db1076b))
* add permitted models through modelId ([f0a4458](https://github.com/ayunis-core/ayunis-core/commit/f0a4458a864138c899740dab0da39196dafe6d07))
* add plausible integration ([30c6ca9](https://github.com/ayunis-core/ayunis-core/commit/30c6ca9f1d3c4053a4e733db88c65ccd07d0b12d))
* Add presidio to prod compose AYC-47 ([fa0d997](https://github.com/ayunis-core/ayunis-core/commit/fa0d9975c4871ea23490ac799096ceb81067e3f4))
* Add privacy mode with PII anonymization for chats AYC-47 ([#18](https://github.com/ayunis-core/ayunis-core/issues/18)) ([296a7f2](https://github.com/ayunis-core/ayunis-core/commit/296a7f21ba7df2fa59bd64451b47ca6dfe67d9b1))
* add product knowledge AYC-52 ([#21](https://github.com/ayunis-core/ayunis-core/issues/21)) ([36685d3](https://github.com/ayunis-core/ayunis-core/commit/36685d3a30ac0df99473b70b29b30b49ac6e7208))
* add provider permissions ([e36c6e9](https://github.com/ayunis-core/ayunis-core/commit/e36c6e9d86fe4b72857439436b44471e147631d4))
* add rag hint to docs ([173416a](https://github.com/ayunis-core/ayunis-core/commit/173416aed0ddad6f4ed9b3150ff22df2aa725ff2))
* add rate limiting to sensitive routes ([a5aeb8e](https://github.com/ayunis-core/ayunis-core/commit/a5aeb8eef0dc113302a08d99f48fdfea0f37a812))
* add release notes widget AYC-62 ([#39](https://github.com/ayunis-core/ayunis-core/issues/39)) ([88b9755](https://github.com/ayunis-core/ayunis-core/commit/88b9755056f71a7063329d4123b31b889999569e))
* add responsiveness to onboarding layout ([6b6a9f9](https://github.com/ayunis-core/ayunis-core/commit/6b6a9f97a4eae1879f519004e5511e50f5a34edf))
* add search and pagination ([#48](https://github.com/ayunis-core/ayunis-core/issues/48)) AYC-64 ([9d89f2e](https://github.com/ayunis-core/ayunis-core/commit/9d89f2e973a410864a4057483179a0b4490f81c5))
* Add Sentry error tracking integration AYC-000 ([87f3bcf](https://github.com/ayunis-core/ayunis-core/commit/87f3bcf87f5e17efd0434dc2ec86597d9859d9d6))
* add subscription seeding to enable E2E tests ([954d3c8](https://github.com/ayunis-core/ayunis-core/commit/954d3c85e5da862f85c6309bcecf0a09b5f17a00))
* add subscription self service ([695b26d](https://github.com/ayunis-core/ayunis-core/commit/695b26d2979039ccae79abebb84ef1906373ba68))
* add super admin flag ([d7004b6](https://github.com/ayunis-core/ayunis-core/commit/d7004b68bda4cf36540016a559c1f3ba46490590))
* add super admin user and subscription management ([ad8d776](https://github.com/ayunis-core/ayunis-core/commit/ad8d776d5391621b1b9ea13e8ceed0c922f408d3))
* add synaforce as provider ([97679c9](https://github.com/ayunis-core/ayunis-core/commit/97679c98c4c7270bba7ae4e115cf62464df57b44))
* add table rendering in markdown parser ([688cb24](https://github.com/ayunis-core/ayunis-core/commit/688cb24a1ff96a412c9b694fe09687b4377b374a))
* add thinking model support for ollama ([5acaf81](https://github.com/ayunis-core/ayunis-core/commit/5acaf812b765ee4eb582708b78d9403a90f5092f))
* add thread title generation for and non stream handler for ollama ([06e4387](https://github.com/ayunis-core/ayunis-core/commit/06e43873ba67cd5383141c03dcf8d5939ef52ba1))
* add time based greetings to New Chat page ([8d45621](https://github.com/ayunis-core/ayunis-core/commit/8d45621d82cdf20ea4fc25d4c47c42cc607732cc))
* add tooltip to document upload when disabled ([#59](https://github.com/ayunis-core/ayunis-core/issues/59)) ([32e0a76](https://github.com/ayunis-core/ayunis-core/commit/32e0a760d15eee89a2dd8f7f15eb60e2034018f8))
* add tooltips to model capabilities in provider card ([d35b04a](https://github.com/ayunis-core/ayunis-core/commit/d35b04ae79fef6ccc278aacd92b484b8570af36b))
* add trial info to super admin page TASK: AYC-39 ([1369805](https://github.com/ayunis-core/ayunis-core/commit/1369805afa5257db90c19c1aedf6ef6d48eb398a))
* add user centrics popup ([5fde203](https://github.com/ayunis-core/ayunis-core/commit/5fde2030161db3bf28103183f6858a9ccb3730bd))
* add vision models AYC-20 ([9c88b7a](https://github.com/ayunis-core/ayunis-core/commit/9c88b7a1d4763dbc461179553b703796ba44728e))
* add warning about mistral ocr when enabling mistral provider ([e80cf6e](https://github.com/ayunis-core/ayunis-core/commit/e80cf6ed410a82f445b1c7baceb86bf2fd51ef83))
* add webhooks for org events ([0520001](https://github.com/ayunis-core/ayunis-core/commit/05200013682b6b1e5bcbd96f7d517562284265ec))
* add word and ppt support ([#33](https://github.com/ayunis-core/ayunis-core/issues/33)) AYC-34 ([9ceec22](https://github.com/ayunis-core/ayunis-core/commit/9ceec220470de23630843694fcac32a3f105c205))
* adjust docs ([6e9ac99](https://github.com/ayunis-core/ayunis-core/commit/6e9ac99ecacda03bb51aeaaed74ec1268bae91e2))
* adjust provider legal confirmation ([8ea6eff](https://github.com/ayunis-core/ayunis-core/commit/8ea6eff00f64a3ea883a14c2a3d90ca263ccee58))
* adjust styles of charts AYC-000 ([60f3399](https://github.com/ayunis-core/ayunis-core/commit/60f3399d9720a099b4fd17c89ab216ad879a4baf))
* adjust system prompt ([f68bb1a](https://github.com/ayunis-core/ayunis-core/commit/f68bb1a347f13b11e797fcfd3e278d49ba8ef353))
* adjust system prompt & add file get tool ([#66](https://github.com/ayunis-core/ayunis-core/issues/66)) ([cbb7fe5](https://github.com/ayunis-core/ayunis-core/commit/cbb7fe5521b4136fd503fc998fd83cb6d3a0138e))
* admin dashboard ([#10](https://github.com/ayunis-core/ayunis-core/issues/10)) AYC-22 ([c6161d3](https://github.com/ayunis-core/ayunis-core/commit/c6161d337c8c3ea63412ebb697f26d2673e4a96f))
* agent creation default model ([#44](https://github.com/ayunis-core/ayunis-core/issues/44)) ([680f243](https://github.com/ayunis-core/ayunis-core/commit/680f243f586b97af9d3875816a6299eab289fa62))
* Agent sharing functionality (AYC-32) ([#15](https://github.com/ayunis-core/ayunis-core/issues/15)) ([adccb13](https://github.com/ayunis-core/ayunis-core/commit/adccb13e8dfe4190a21e9b0fe4aa68471014d15d))
* agents list tabs ([#63](https://github.com/ayunis-core/ayunis-core/issues/63)) ([9f384b0](https://github.com/ayunis-core/ayunis-core/commit/9f384b06154ac6f88f82378f191d733075257cb3))
* allow admins to send reset pw email to users ([#28](https://github.com/ayunis-core/ayunis-core/issues/28)) ([7ad7293](https://github.com/ayunis-core/ayunis-core/commit/7ad72937e2d9a1abe5e32f6f3aa9367b844fa35b))
* allow disabling of registration ([b0d5b94](https://github.com/ayunis-core/ayunis-core/commit/b0d5b941617c58826d949c9f0ae07655debb0244))
* Allow invite creation without active subscription ([45e7f10](https://github.com/ayunis-core/ayunis-core/commit/45e7f10aa6ef0518568d94a5152c15261189a294))
* allow password change ([0594cce](https://github.com/ayunis-core/ayunis-core/commit/0594cce475baf6d827d0f0d9ad734f03e2924025))
* allow superadmins to set org default model TASK: AYC-38 ([7555030](https://github.com/ayunis-core/ayunis-core/commit/755503028e43ef16f624750c58aec27b36461fc8))
* allow toggling of providers ([7e74dd0](https://github.com/ayunis-core/ayunis-core/commit/7e74dd0d390e704b8b2cdda017f9cd345ccf9ef3))
* allow trial create and update for super admins TASK: AYC-39 ([c1c150c](https://github.com/ayunis-core/ayunis-core/commit/c1c150c935f0d9b89daf6ca943c8a2f544d2a2fb))
* anonymous models ([#19](https://github.com/ayunis-core/ayunis-core/issues/19)) AYC-44 ([9f39579](https://github.com/ayunis-core/ayunis-core/commit/9f3957906b111ddba12599d1ca92ce57678f2623))
* archive models AYC-65 ([#52](https://github.com/ayunis-core/ayunis-core/issues/52)) ([35b6ab3](https://github.com/ayunis-core/ayunis-core/commit/35b6ab32784e2d7c0792c9b0d5bbc05b38f4deaf))
* Assistant message copy button ([#45](https://github.com/ayunis-core/ayunis-core/issues/45)) ([313928f](https://github.com/ayunis-core/ayunis-core/commit/313928ff8375b3ebe7645e80197606bc35eae73f))
* Auto-focus search input in ChatsFilters ([#43](https://github.com/ayunis-core/ayunis-core/issues/43)) ([bcb79b6](https://github.com/ayunis-core/ayunis-core/commit/bcb79b6d234b021e1b63cc0aee11c31ae3aeffdd))
* AYC-40 add sentry ([5981913](https://github.com/ayunis-core/ayunis-core/commit/5981913c62f8565ff1f61643270b81fc993cbd3d))
* AYC-40 avoid throwing errors if not necessary. fix linting ([c5548e6](https://github.com/ayunis-core/ayunis-core/commit/c5548e63a0293bac971ae405e4d67bf0494f6d2a))
* AYC-54 disable self service registration ([#23](https://github.com/ayunis-core/ayunis-core/issues/23)) ([ba9ce69](https://github.com/ayunis-core/ayunis-core/commit/ba9ce690e2ddd5fb002c16b1d8047253b6c69d96))
* bulk invite AYC-66 ([#56](https://github.com/ayunis-core/ayunis-core/issues/56)) ([3e91a0d](https://github.com/ayunis-core/ayunis-core/commit/3e91a0d5fc71c83e470e58946cab50b648cc4f04))
* clarify models in readme ([49801f0](https://github.com/ayunis-core/ayunis-core/commit/49801f0f1c2c4972fe48cfe4d4bdbf9ecda4a75b))
* clarify models in readme ([9ab6106](https://github.com/ayunis-core/ayunis-core/commit/9ab6106a9c92d6701f12a4e2e0537d0f968e2da6))
* clean up on model delete ([58ace17](https://github.com/ayunis-core/ayunis-core/commit/58ace174bd3d501b317ed0c4d04d373eff935420))
* clear existing sources ([cc1cf16](https://github.com/ayunis-core/ayunis-core/commit/cc1cf16207ffe74909e77b396071be6888878307))
* delete permitted models when provider is deleted ([a012795](https://github.com/ayunis-core/ayunis-core/commit/a01279556eb8c18fce0c626adea814bf079f031c))
* display flag for models ([7b4affe](https://github.com/ayunis-core/ayunis-core/commit/7b4affea7bc2c3a87ca6ac70c7fe4c31b5f75d79))
* display integrations as shadcn items ([ea0bbfc](https://github.com/ayunis-core/ayunis-core/commit/ea0bbfce5ad025c9e1442b2f8352da16c6aae07c))
* display tools on agent card ([2f6f39e](https://github.com/ayunis-core/ayunis-core/commit/2f6f39e6302fcb76dfd0351ca1f955cf40bc7472))
* don't include encrypted thinking content and make reasoning effort low ([76aa788](https://github.com/ayunis-core/ayunis-core/commit/76aa788b99371119b3e93cd4ae05f2033eedca5a))
* enable code execution on data sources ([609af07](https://github.com/ayunis-core/ayunis-core/commit/609af072440a9fc1aae695c96edd9688e77525fa))
* enable custom tools in inference endpoint ([751eb3f](https://github.com/ayunis-core/ayunis-core/commit/751eb3f3bb7f8113b2410b0915887dee9deeed4e))
* enable internet search in production ([e658aa3](https://github.com/ayunis-core/ayunis-core/commit/e658aa372eea66acfdb9197ccf64c3173b67b93e))
* enable MCP tool integrations ([12b974e](https://github.com/ayunis-core/ayunis-core/commit/12b974e2a2a5919f9bf0b301ec0d493eaeb3383e))
* enable model management for super admins and org default model TASK: AYC-38 ([cd79a50](https://github.com/ayunis-core/ayunis-core/commit/cd79a502f9ae8057d1705ad3ab25b25b7c954f64))
* enable name change for users ([315f040](https://github.com/ayunis-core/ayunis-core/commit/315f040982b91be910790aa47f40e33d7c9cb008))
* enable seeding of test data ([ec1171d](https://github.com/ayunis-core/ayunis-core/commit/ec1171d187d63ce8bd3a9d1d578916c7fd903baf))
* enable sidebar expand on mobile ([db08c75](https://github.com/ayunis-core/ayunis-core/commit/db08c7563999e82887b8feb21b9f00054cf2a21d))
* enable streaming for mistral ([a20fb50](https://github.com/ayunis-core/ayunis-core/commit/a20fb50f79b98bea0ce04a9c5f820fa7fbd7a6c8))
* enable thread rename ([#47](https://github.com/ayunis-core/ayunis-core/issues/47)) ([e1a7b37](https://github.com/ayunis-core/ayunis-core/commit/e1a7b378b6aaa14717cee02caab0d864bd389eda))
* enable user delete from CLI ([0a98a28](https://github.com/ayunis-core/ayunis-core/commit/0a98a2874b42e4ff06a33a9cee995f97a7eff42e))
* Enhance backend logging with user/request context AYC-000 ([8deddd1](https://github.com/ayunis-core/ayunis-core/commit/8deddd197fab7ebaff11a5633504bf54bfdb309f))
* fair use policy AYC-69 ([#65](https://github.com/ayunis-core/ayunis-core/issues/65)) ([c83186f](https://github.com/ayunis-core/ayunis-core/commit/c83186f54a87575af05260ee06eb98b8122e2f39))
* finalize first draft of MCP client ([107e009](https://github.com/ayunis-core/ayunis-core/commit/107e0098db3059241dec801d9edc69070bd42660))
* finalize subscription button ([2f2dcdd](https://github.com/ayunis-core/ayunis-core/commit/2f2dcdd97872d43744a55624723a8f4f981816a9))
* finalize webhooks ([71107b0](https://github.com/ayunis-core/ayunis-core/commit/71107b09d0440bcac96757b545ed1754636d0998))
* finish document handling ([80dfc78](https://github.com/ayunis-core/ayunis-core/commit/80dfc78c7c2a6ee9a437a7a4f5e8a2c65823d984))
* fix source creation flow ([c9f2312](https://github.com/ayunis-core/ayunis-core/commit/c9f2312a435c9de9d073cfae57dd6ad8c932d247))
* hide integrations from agent if none exist ([04578af](https://github.com/ayunis-core/ayunis-core/commit/04578af25ebbe4baa60dc7cba72ca825e8dda4ee))
* hint user to embedding model on files disabled ([a0a84d7](https://github.com/ayunis-core/ayunis-core/commit/a0a84d7fc5a6873ec1c7b9f7408885e8a1a2ceb1))
* implement admin role check and enhance integration card UI ([39f720a](https://github.com/ayunis-core/ayunis-core/commit/39f720a5411233845a22441131e4079338704aeb))
* implement drag and drop for file upload AYC-000 ([#70](https://github.com/ayunis-core/ayunis-core/issues/70)) ([92aebd4](https://github.com/ayunis-core/ayunis-core/commit/92aebd4c5ee3786ce57c106635427b8acc8ed12c))
* improve abort and tool display ([cb01541](https://github.com/ayunis-core/ayunis-core/commit/cb015419038d5af7e64a449c4af72695543a9041))
* Improve agent and prompt button empty states AYC-000 ([92a7984](https://github.com/ayunis-core/ayunis-core/commit/92a798487ba9666fbdd3f5dc92e34c01416a8298))
* improve agent source add flow ([290386d](https://github.com/ayunis-core/ayunis-core/commit/290386d002ba6eb6e72af25a3bc8e2de3ff32957))
* improve chat message markdown styles ([725ad4d](https://github.com/ayunis-core/ayunis-core/commit/725ad4db86f9008e8bfa7830c55a0abf7ed5d44e))
* improve chat page data input ([36f06b9](https://github.com/ayunis-core/ayunis-core/commit/36f06b97d49b8f9d4c7f32f90b5a594f3429c35b))
* improve code block display ([ceb0ab1](https://github.com/ayunis-core/ayunis-core/commit/ceb0ab1b4c2c9cec9e7082fa9557ebf9d4245c50))
* improve code execution tool prompt ([c923c37](https://github.com/ayunis-core/ayunis-core/commit/c923c371209a9dfc24912c80e50acd9f16553c7f))
* improve docs ([eeb56f5](https://github.com/ayunis-core/ayunis-core/commit/eeb56f5452e270ba21e64afff4e352eac6aa87a9))
* improve email widget ([88d47b1](https://github.com/ayunis-core/ayunis-core/commit/88d47b181b5c4490edff9d2a014cb6dbf17bf9ae))
* improve error display on source creation AYC-000 ([#38](https://github.com/ayunis-core/ayunis-core/issues/38)) ([c41c6ed](https://github.com/ayunis-core/ayunis-core/commit/c41c6ed32b6b1e881dac7cadcec535e8e5bfb0ee))
* improve error handling in chats ([f5e7f32](https://github.com/ayunis-core/ayunis-core/commit/f5e7f3235d216280e347b372c9ead15396b09f0d))
* improve message layout ([314d63b](https://github.com/ayunis-core/ayunis-core/commit/314d63bfdef457af0913f15fec5863e1e27b3bdd))
* improve onboarding layout ([1f2f01f](https://github.com/ayunis-core/ayunis-core/commit/1f2f01fd1efb4f2d6bd4b2d84f47a45e5e2c97f3))
* improve onboarding layout ([5968fcb](https://github.com/ayunis-core/ayunis-core/commit/5968fcb4c5a2790ea3c0187a4daf26f718b2a6f8))
* improve onboarding layout with i18n and new design ([#54](https://github.com/ayunis-core/ayunis-core/issues/54)) ([c17fbbf](https://github.com/ayunis-core/ayunis-core/commit/c17fbbf1ef766b61d7e8312e48285e9d9c1757a9))
* improve pricing wording ([eb1f6bd](https://github.com/ayunis-core/ayunis-core/commit/eb1f6bd3e9ff02ec582c40d641dbb10c43498015))
* improve readme ([b808f76](https://github.com/ayunis-core/ayunis-core/commit/b808f767b448e385e1a897a9010d8ffbbe2925ff))
* improve scrolling behavior ([2fa98d9](https://github.com/ayunis-core/ayunis-core/commit/2fa98d93394a21057d0ccffe474d68c888e1a631))
* increase context for ollama inference handler ([8d3b0a5](https://github.com/ayunis-core/ayunis-core/commit/8d3b0a547a4e04ca7f33a2c3fd1785c57a2b69e2))
* increase default ollama context length ([d9e6f31](https://github.com/ayunis-core/ayunis-core/commit/d9e6f317f633d696993d2d013298b98be433d637))
* increase max iterations to 20 ([7ae533e](https://github.com/ayunis-core/ayunis-core/commit/7ae533e2f287ca12e21afdb06e4172da089918ce))
* integrate code generation and finalize docs from llms ([65486bc](https://github.com/ayunis-core/ayunis-core/commit/65486bc5bc1feed5b4b637151832bb2f5ffb91e6))
* make agent card clickable ([cf7ee4c](https://github.com/ayunis-core/ayunis-core/commit/cf7ee4c96bcd9ccc2bd964cd2cfcaa2bc584b746))
* make agent dialog resizable ([c6ad6de](https://github.com/ayunis-core/ayunis-core/commit/c6ad6de9c462e5936921e1665c02f49762f3c3ec))
* make brave internet search work ([e0ee18e](https://github.com/ayunis-core/ayunis-core/commit/e0ee18e5a4666e87af330e5946511093082f12af))
* make embedding dimensions flexible ([0aa57a4](https://github.com/ayunis-core/ayunis-core/commit/0aa57a4115d7419177b3679f5aaa24a8946bd1a0))
* memo Markdown component ([e5218b1](https://github.com/ayunis-core/ayunis-core/commit/e5218b1720197fe3d79e5f863cb50fb203c99087))
* merge CLAUDE & AGENTS AYC-000 ([0c0b029](https://github.com/ayunis-core/ayunis-core/commit/0c0b029132065918235e1ef5d0023ed854a4df7b))
* merge repositories ([abd32dc](https://github.com/ayunis-core/ayunis-core/commit/abd32dc463315572027d3b73edc8b5aa11db36ee))
* migrate openai to new response endpoint ([db1525b](https://github.com/ayunis-core/ayunis-core/commit/db1525b96272f1117fb581566b42090f627ddc98))
* minor mcp improvements ([d92cec1](https://github.com/ayunis-core/ayunis-core/commit/d92cec1a9c76fe179220ed9ca295513c3c50a019))
* password visibility toggle ([#62](https://github.com/ayunis-core/ayunis-core/issues/62)) ([5ac605a](https://github.com/ayunis-core/ayunis-core/commit/5ac605a8a3139d3aa071e213e788162828946971))
* Preserve emojis when pasting into chat input ([#26](https://github.com/ayunis-core/ayunis-core/issues/26)) ([81f3aab](https://github.com/ayunis-core/ayunis-core/commit/81f3aabbaccd00d4865c18b826b421be984ff7c1))
* reconnect to thread before message send ([68fffed](https://github.com/ayunis-core/ayunis-core/commit/68fffed4f2202f625b16ad2bb00b981c6cdecaaf))
* redesign chat input ([ec074f3](https://github.com/ayunis-core/ayunis-core/commit/ec074f388e39fdc47d226e6917f0309889f2dd45))
* refresh token in guard if expired ([7259bfa](https://github.com/ayunis-core/ayunis-core/commit/7259bfaf9a57d2bde058a35d656af0677be49ac3))
* remove badges ([6bbdfa5](https://github.com/ayunis-core/ayunis-core/commit/6bbdfa570108ccd8a29b4e14b46f31f241009437))
* remove non implemented functionality from chat input ([0ac250d](https://github.com/ayunis-core/ayunis-core/commit/0ac250d4ebf49740074dd5b6e56b9bef946ea714))
* remove unfinished models ([896fcb1](https://github.com/ayunis-core/ayunis-core/commit/896fcb1e0920e5dff91a06f655994bc86759a8bc))
* return invite accept url to frontend when no email config present ([bf43ff3](https://github.com/ayunis-core/ayunis-core/commit/bf43ff3e63e375e1d29aa85ae7b5dd43f86d8e1b))
* show price when creating a subscription ([8c2b9df](https://github.com/ayunis-core/ayunis-core/commit/8c2b9dfeb3bfacf5e939f40bc647c0b62d658580))
* skip legal acceptance checks for self hosters ([50ee0c9](https://github.com/ayunis-core/ayunis-core/commit/50ee0c94f7f93fc10b0156d558d4a000a607805d))
* small design improvements ([e9f6e7f](https://github.com/ayunis-core/ayunis-core/commit/e9f6e7f200efcf5a3a2c738f2034dc8ae3dd3c03))
* sort models by country first ([00d5783](https://github.com/ayunis-core/ayunis-core/commit/00d5783d0c483f420afce7978d8f789babdf36eb))
* Strip markdown from generated thread titles ([#42](https://github.com/ayunis-core/ayunis-core/issues/42)) ([c5fd2c6](https://github.com/ayunis-core/ayunis-core/commit/c5fd2c6e7fe3e143e351ce89b64f9d696405e02d))
* **subscription:** add trial message limit configuration and entity ([99dbad7](https://github.com/ayunis-core/ayunis-core/commit/99dbad70f453b8c9902272e530cf7b28b4560644))
* **subscriptions:** implement domain-specific error handling for trial operations ([4625a5c](https://github.com/ayunis-core/ayunis-core/commit/4625a5c6c608091c282314fd4b8f97db8d95b2f6))
* trim context to 80k, show warning on long chats AYC-68 ([#60](https://github.com/ayunis-core/ayunis-core/issues/60)) ([a75783e](https://github.com/ayunis-core/ayunis-core/commit/a75783e6c59022323e484c3fd5b0dfd21203d286))
* update chart components with new features ([049d9ff](https://github.com/ayunis-core/ayunis-core/commit/049d9ff93b19e8ceaa3fd6cf31af325edfa19255))
* update example env ([ff5ebbe](https://github.com/ayunis-core/ayunis-core/commit/ff5ebbed95c4c5eb7c24b066c4f7dbfa170696d6))
* update privacy policy link ([06a0b61](https://github.com/ayunis-core/ayunis-core/commit/06a0b61b336c3056780f99412bec0cfae0fd8833))
* update readme to include example models ([e90a088](https://github.com/ayunis-core/ayunis-core/commit/e90a08825ce2bf4fe0e2cea445252dd87f373fde))
* use id of model instead of name and provider ([7260569](https://github.com/ayunis-core/ayunis-core/commit/7260569c77a3ec33c2d423de9149156c1dbc5834))


### Bug Fixes

* add buffer time on reconnect ([98ef20a](https://github.com/ayunis-core/ayunis-core/commit/98ef20ae142e915ff02abb25cbdfdbb6f67e635c))
* add cross-platform favicons ([82cc8cd](https://github.com/ayunis-core/ayunis-core/commit/82cc8cd81de24e6a49a7f6c0959ea4fa08ec0c8d))
* add current model to blacklist on agent model replace ([2404845](https://github.com/ayunis-core/ayunis-core/commit/24048456e4f458a54e4a6ff4a40e24f3d2bbf08c))
* add fallback for uuid in http context ([2c09c2d](https://github.com/ayunis-core/ayunis-core/commit/2c09c2d36a90b88c3e00d793b87c26514e89fb26))
* add legal links to onboarding layout ([ae4846a](https://github.com/ayunis-core/ayunis-core/commit/ae4846a661180c3868a67e879c69cab78b291485))
* add markdown hint to system prompt AYC-000 ([f452784](https://github.com/ayunis-core/ayunis-core/commit/f452784955bff93259614328ed1cde49dff90ccc))
* add max height to chat input ([362f1c4](https://github.com/ayunis-core/ayunis-core/commit/362f1c4c4699006984b13257c7ac35876cc0e676))
* add migration for optional inviter ([a7ce48c](https://github.com/ayunis-core/ayunis-core/commit/a7ce48c025db5242bc9d1cc5f2e6d42961d21137))
* add missing header ([5ee3757](https://github.com/ayunis-core/ayunis-core/commit/5ee375700a624292114d5772552d0b32e1ba8da1))
* add missing translation ([d28bd8b](https://github.com/ayunis-core/ayunis-core/commit/d28bd8b3787234dd5fbaad997fed10657f4f3e11))
* add missing translations ([321f241](https://github.com/ayunis-core/ayunis-core/commit/321f2411e5ec224a43d4fbc8c6ddec8aaa4ea8c3))
* add missing translations ([04b6575](https://github.com/ayunis-core/ayunis-core/commit/04b6575c95817f9b00c746ca9c342fff78feef8b))
* add missing translations ([995de48](https://github.com/ayunis-core/ayunis-core/commit/995de48b9bf67f1cd18c193938189d1a9539f02f))
* add missing use case to model module ([836ed26](https://github.com/ayunis-core/ayunis-core/commit/836ed26e1f3d4ca565bb18ac16598f13ee71a5a6))
* add missing user error ([054b4ee](https://github.com/ayunis-core/ayunis-core/commit/054b4ee6827cd28c0af402eafa56a1689c2d0aec))
* add npm ci step to GitHub Actions workflow ([ce3fb98](https://github.com/ayunis-core/ayunis-core/commit/ce3fb9816406a6e04ef4e9049c53e54d73f2870c))
* add permissions for code generation ([b3f1794](https://github.com/ayunis-core/ayunis-core/commit/b3f1794e566693c8417cbc0f355127751162588d))
* Add proper names and description for Legal MCP AYC-000 ([f3a0324](https://github.com/ayunis-core/ayunis-core/commit/f3a03247ad11264a692acbc793def82e29e6b5f9))
* add query keys to update mutations ([3548202](https://github.com/ayunis-core/ayunis-core/commit/3548202f52eb11839e64cea177e1c65f52e64999))
* add required props to openai normalization AYC-58 ([6fe9e88](https://github.com/ayunis-core/ayunis-core/commit/6fe9e88c765f9e5cfe7f6859685726dd2fa713d8))
* add rollback mechanism after cancel and error ([34ce80b](https://github.com/ayunis-core/ayunis-core/commit/34ce80bdbdd52ea5be222deae5fae4c8ff961fc4))
* add separate host port ([ad4fcde](https://github.com/ayunis-core/ayunis-core/commit/ad4fcde6add182f42b85a23cbc425c7481859fb3))
* add timeout config to docker proxy ([8fefa2d](https://github.com/ayunis-core/ayunis-core/commit/8fefa2d52bc2a5738f90444720878f899f08c8f8))
* add tools to ollama ([421e8b4](https://github.com/ayunis-core/ayunis-core/commit/421e8b4cc853e2539fcf8788ff37645cb9828e81))
* adjust code execution prompt AYC-000 ([#37](https://github.com/ayunis-core/ayunis-core/issues/37)) ([b5239a5](https://github.com/ayunis-core/ayunis-core/commit/b5239a57b1561bf3b65bd9ebda874efd9df396ae))
* adjust code execution tool description AYC-000 ([a5516bf](https://github.com/ayunis-core/ayunis-core/commit/a5516bf01e497f0be1d8a39a8b809138b88e9de5))
* adjust consent defaults ([8e96af2](https://github.com/ayunis-core/ayunis-core/commit/8e96af218dda01cd670336f48ec66113865360ba))
* adjust license badge ([c70d2f9](https://github.com/ayunis-core/ayunis-core/commit/c70d2f9e3484ee58ed02f727e75b3015a1a761bf))
* adjust message streaming logic ([b338745](https://github.com/ayunis-core/ayunis-core/commit/b3387450cfe43b34caf2a1764f6f4ccddb3ba951))
* admin check for deleting users ([ac05098](https://github.com/ayunis-core/ayunis-core/commit/ac05098644e2617113b2b1ad6cd09fe334c4f61c))
* automatically run migrations on startup ([82826cd](https://github.com/ayunis-core/ayunis-core/commit/82826cd3cc9230f9c6de4b762d606070b2479d52))
* avoid connection loss for inactive tabs ([3657808](https://github.com/ayunis-core/ayunis-core/commit/36578083aec1bfeb564cfae56dcc9bc74dc02861))
* calendar widget review notes. ([33ef81c](https://github.com/ayunis-core/ayunis-core/commit/33ef81c0540c13a61898915d667a149889c1b07e))
* cascade legal acceptance delete on user delete ([c354d92](https://github.com/ayunis-core/ayunis-core/commit/c354d9284a0a13d97e32cf1a233c22b394f4df70))
* **chat-input:** fix add prompt item alignment in plus button menu ([#67](https://github.com/ayunis-core/ayunis-core/issues/67)) ([1b78bd5](https://github.com/ayunis-core/ayunis-core/commit/1b78bd544fc4d4c31f8ff0b0eb63faf63e4dfa4d))
* check createdBy added in migrations ([f9f8ec7](https://github.com/ayunis-core/ayunis-core/commit/f9f8ec7287b60c185007e36572eeaf428d463f47))
* check email before creating and accepting invites ([220c9fe](https://github.com/ayunis-core/ayunis-core/commit/220c9fe0986038f155b7790730fe92532e721db2))
* check partially migrated enum ([1d940fb](https://github.com/ayunis-core/ayunis-core/commit/1d940fb31031538edb7acca7f45a5ca4840f4efd))
* check password validity on invite accept ([b17ae20](https://github.com/ayunis-core/ayunis-core/commit/b17ae20d7e0cc8f687bedf4ce06049ce37072f63))
* check provider permission on model permission create ([df8ebcf](https://github.com/ayunis-core/ayunis-core/commit/df8ebcfa8c63bbfc0b96907d436cdd685e478ff2))
* close thinking block on tool use message content ([f75a535](https://github.com/ayunis-core/ayunis-core/commit/f75a535576dc22a795ce37115263a8b312306f46))
* code style ([7957ef3](https://github.com/ayunis-core/ayunis-core/commit/7957ef39e8d2e2a9384ab7ec5350e963b95e3dcc))
* correct customer number ([a19a6a5](https://github.com/ayunis-core/ayunis-core/commit/a19a6a5f319081e8505ab5c50b7be57319ec110b))
* correct dist paths in package.json scripts ([b61d23c](https://github.com/ayunis-core/ayunis-core/commit/b61d23c7cca94a8fbb8a8c4e4fdd3c4c85f78850))
* correct entry point path in Dockerfile.test ([c98cea6](https://github.com/ayunis-core/ayunis-core/commit/c98cea605bbcaf469a0e74daf4d1d9faf9afff21))
* correct frontend build path in Dockerfile.test ([fbb49e7](https://github.com/ayunis-core/ayunis-core/commit/fbb49e7c21b353c3a241bac252480b0823756b56))
* create pgvector extension in first migration ([c6a85f8](https://github.com/ayunis-core/ayunis-core/commit/c6a85f86c729193efbbf771df96da920ffab7036))
* delete invite if user gets deleted ([b946ad6](https://github.com/ayunis-core/ayunis-core/commit/b946ad6e3e4a1b45180fd9ff9d892a296f419ff6))
* display text in widgets ([afa376f](https://github.com/ayunis-core/ayunis-core/commit/afa376f068ffc4a315a0bab31941f8a1681b8d54))
* docker build and structure ([9af5828](https://github.com/ayunis-core/ayunis-core/commit/9af5828f23d99cdf2f91a0b4422aad09fba41e7d))
* don't expose unused minio ports ([dfcd4dc](https://github.com/ayunis-core/ayunis-core/commit/dfcd4dc8af4822b219e2ebb52494806b8bef80b2))
* don't require legal acceptance for ayunis provider ([37222ef](https://github.com/ayunis-core/ayunis-core/commit/37222ef6d4cc436eb900230bf19b6c69f1288d30))
* E2E tests passing with improved mock handlers and test expectations ([37ab25a](https://github.com/ayunis-core/ayunis-core/commit/37ab25a45b1d1ba81c7b1c8812fb80794ca5e263))
* end ollama stream when chunk contains done ([d208647](https://github.com/ayunis-core/ayunis-core/commit/d2086471fc2f4ccc672bad5f79b5fcebe4587da6))
* fetch auth query with cache ([8b2fc8e](https://github.com/ayunis-core/ayunis-core/commit/8b2fc8e5e25311999cfafbb19e6f3cd2a7593659))
* fix agent source mapping ([6a658da](https://github.com/ayunis-core/ayunis-core/commit/6a658dae927f02ab4d273e96fb71a6d24e954f35))
* Fix Ayunis Core translation AYC-000 ([4668583](https://github.com/ayunis-core/ayunis-core/commit/4668583a1934ac58a5a141f6cea20b1a019a7f48))
* fix build ([a44d33e](https://github.com/ayunis-core/ayunis-core/commit/a44d33e636628299a777921872eb2ad7d3e4aeee))
* fix cache handling in provider management ([57d0b39](https://github.com/ayunis-core/ayunis-core/commit/57d0b3964e86ad09f9b06313f72481d4e1e370b0))
* fix caching issue in chats ([bf0bb02](https://github.com/ayunis-core/ayunis-core/commit/bf0bb023ee3e3f3c07c5aacf6f0665156b1f124c))
* fix caching issue when creating prompt ([f6133a6](https://github.com/ayunis-core/ayunis-core/commit/f6133a6adf5ee14f8a13611b22e0389b23b4333b))
* fix caching issues on thread create ([0be1978](https://github.com/ayunis-core/ayunis-core/commit/0be19787d9379f871b705e0da014e95c86ac27a9))
* fix caching keys ([b799a69](https://github.com/ayunis-core/ayunis-core/commit/b799a69a21f3edc18c172833a883a4707e1d3dd3))
* fix cascading on delete AYC-000 ([#34](https://github.com/ayunis-core/ayunis-core/issues/34)) ([fea0fcc](https://github.com/ayunis-core/ayunis-core/commit/fea0fccabb077f7c7f922bc0e44d277c374ea5f5))
* fix chat message ordering and encoding ([690af54](https://github.com/ayunis-core/ayunis-core/commit/690af541479a5f09bb840543b1d3d3140ddf875d))
* fix cleanup and add announcable org id as env variable AYC-000 ([#51](https://github.com/ayunis-core/ayunis-core/issues/51)) ([933dbe5](https://github.com/ayunis-core/ayunis-core/commit/933dbe5b8d8eafbe45fad22ad08f8c54f71ac94f))
* fix cli module imports AYC-000 ([fc80ea1](https://github.com/ayunis-core/ayunis-core/commit/fc80ea1d2dcc10afb6dcd375bc08d7abaf33704d))
* fix code execution tool input to be compatible to openai ([a48aae6](https://github.com/ayunis-core/ayunis-core/commit/a48aae60bcd47e9640c107c3aec1812d00d08c87))
* Fix confirm modal closing ([#24](https://github.com/ayunis-core/ayunis-core/issues/24)) ([f4bd4fd](https://github.com/ayunis-core/ayunis-core/commit/f4bd4fd988e1c6fe1c4733bb66b47ae329ad6b5b))
* fix confirmation modals AYC-000 ([#35](https://github.com/ayunis-core/ayunis-core/issues/35)) ([4ae9aca](https://github.com/ayunis-core/ayunis-core/commit/4ae9acaff2bde03ed10d5d3517bdc0751bed4554))
* fix cors ([f95f15e](https://github.com/ayunis-core/ayunis-core/commit/f95f15ed6d038b0b7ad5af350bae40ae63507538))
* fix email template inviter name handling ([f5848dc](https://github.com/ayunis-core/ayunis-core/commit/f5848dc91aef3c738057e6bb2d5f9c80ba0f4086))
* fix env variable mapping ([1824417](https://github.com/ayunis-core/ayunis-core/commit/182441760a9739ac8d740d4614903fa3d6e35d1a))
* fix formatting TASK: AYC-38 ([4c81be8](https://github.com/ayunis-core/ayunis-core/commit/4c81be84612e602c4ee12697682af1f02f4e97a7))
* fix function annotation ([753ab1c](https://github.com/ayunis-core/ayunis-core/commit/753ab1c0c96ef83189549926fe5d5850afde6b1f))
* fix height of textarea ([00f7a4a](https://github.com/ayunis-core/ayunis-core/commit/00f7a4a1a2e6c63ea56ad1d645cca5e18ec846c6))
* fix host and container port env substitution ([8e83a10](https://github.com/ayunis-core/ayunis-core/commit/8e83a1011f0f03601312f394091776bb89247f5c))
* fix ID type for legal acceptance references ([a8e2122](https://github.com/ayunis-core/ayunis-core/commit/a8e21222232356567aa950e47c7150292da679b7))
* fix idee assignment of child chunks ([b2132fa](https://github.com/ayunis-core/ayunis-core/commit/b2132fa791207ed5e08e23e2b5546e4166f00597))
* fix invite flow ([#68](https://github.com/ayunis-core/ayunis-core/issues/68)) ([33028fa](https://github.com/ayunis-core/ayunis-core/commit/33028faadcfcb5fa2c09119f77542c30db0ef3f4))
* fix key of multiple tool calls ([f32a3a3](https://github.com/ayunis-core/ayunis-core/commit/f32a3a39a56c2cd056089659373667985ee3b1d0))
* fix label display on pie charts ([c47be86](https://github.com/ayunis-core/ayunis-core/commit/c47be86ce10c745861598d957a189ed88f8f2c26))
* fix layout issues on wider code blocks ([51c5084](https://github.com/ayunis-core/ayunis-core/commit/51c5084fb8548e6671e313a358b9307310a814df))
* fix linting and tsx errors TASK: AYC-000 ([6c62685](https://github.com/ayunis-core/ayunis-core/commit/6c6268521ff8fa602819e113cf59e652ab52d6f5))
* fix linting error ([a6cba4d](https://github.com/ayunis-core/ayunis-core/commit/a6cba4db6632314f38ba0d676594c467607d066d))
* fix linting errors ([6dfdf68](https://github.com/ayunis-core/ayunis-core/commit/6dfdf684a3d8f762dcf18c41c9a248c505c41c59))
* fix linting errors ([5b3cd55](https://github.com/ayunis-core/ayunis-core/commit/5b3cd5574e54ec8b751bc516b4d082738a402c78))
* fix location of frontend in build ([cb2f472](https://github.com/ayunis-core/ayunis-core/commit/cb2f4729d5ca83606dfd76b6eaaa8e04acdf4be7))
* fix mapper for non existent chunks ([38e29c3](https://github.com/ayunis-core/ayunis-core/commit/38e29c3f4da97415752df9765e0e3b15c6ee31be))
* fix migraiton ([e393df6](https://github.com/ayunis-core/ayunis-core/commit/e393df6e54f60cf967bb23e93e621db5e66be2d5))
* fix migration ([5e148bb](https://github.com/ayunis-core/ayunis-core/commit/5e148bb12128994f1a60b6904a016a5bea8f3edd))
* fix migration ([bdb6216](https://github.com/ayunis-core/ayunis-core/commit/bdb621670fd53f6566799369cfb3b1b4210c6e6b))
* Fix model creation and max tokens ([ac13e55](https://github.com/ayunis-core/ayunis-core/commit/ac13e5544b76dd142adf3c03cbc7475ab66a7a2f))
* fix naming, remove thinking from thread title response ([024e8ab](https://github.com/ayunis-core/ayunis-core/commit/024e8ab3c696dc4d71197d52398c210af2013f01))
* fix optimistic update on user default model ([bf1df26](https://github.com/ayunis-core/ayunis-core/commit/bf1df2658ce2b8444ef9bc7a3731ed8bc5b1aae0))
* fix overlay issue on chrome ([a54f90d](https://github.com/ayunis-core/ayunis-core/commit/a54f90dfd73ae9603e9673457f976c11d1a163d6))
* fix permitted model and provider deletion ([3c95aa1](https://github.com/ayunis-core/ayunis-core/commit/3c95aa101b49bf6d45e871407906711253fb9e2c))
* fix permitted provider record ([1d2505b](https://github.com/ayunis-core/ayunis-core/commit/1d2505bd0248c6e83b024d01788f0208b690f30c))
* fix pg healthcheck ([a5a0ef0](https://github.com/ayunis-core/ayunis-core/commit/a5a0ef018e4c04356950b71ce95096faea4151b5))
* fix pg healthcheck again ([208f268](https://github.com/ayunis-core/ayunis-core/commit/208f268dfc5dd01d80866cdf2113acf1ea045e1a))
* fix pg healthcheck again ([e9eca7d](https://github.com/ayunis-core/ayunis-core/commit/e9eca7d2d6b10527ecd4cf6b4c35f235c1a7b388))
* fix pg healthcheck again ([3f5587c](https://github.com/ayunis-core/ayunis-core/commit/3f5587c75a8a710224c84098dccdb6e739a6b848))
* fix pg healthcheck again ([2951343](https://github.com/ayunis-core/ayunis-core/commit/2951343d4535d742d544adbfb6dc149413c14be8))
* fix pg healthcheck again ([2d6acd4](https://github.com/ayunis-core/ayunis-core/commit/2d6acd4f75f7a068b905ec3413f33c0a8c4ed8c6))
* fix pg healthcheck again ([9414fbb](https://github.com/ayunis-core/ayunis-core/commit/9414fbb478428cdc09835b4d281c086b11dda75b))
* fix query key for prompt creation ([5b679dc](https://github.com/ayunis-core/ayunis-core/commit/5b679dc757d08fdd795ad89023fb93708e980006))
* fix query keys and remove console logs ([eccd94d](https://github.com/ayunis-core/ayunis-core/commit/eccd94d53e470e65efd8347c362597d6a428d55e))
* fix query keys for updating models ([9931ccf](https://github.com/ayunis-core/ayunis-core/commit/9931ccf6c9f887f7a97e59454645a498a269df03))
* fix README ([752541b](https://github.com/ayunis-core/ayunis-core/commit/752541b502e2b975357f733d3dab55768735a6b6))
* fix redirect when not logged in ([4e035fc](https://github.com/ayunis-core/ayunis-core/commit/4e035fc5730f5ec6fc68ef66e2dd67636d9e6e26))
* fix registration wording and user name change caching ([128f00b](https://github.com/ayunis-core/ayunis-core/commit/128f00b1d48d29b6707f78fa046f959afb18e522))
* fix return type of get subscription use case ([1fddbe0](https://github.com/ayunis-core/ayunis-core/commit/1fddbe0f34cdae00b1f64c09300db96279cf56fd))
* fix shift enter command ([edb3aa3](https://github.com/ayunis-core/ayunis-core/commit/edb3aa302aac6073cf94361a95bd07603de2cdb6))
* fix shift+enter key for newline ([1fed868](https://github.com/ayunis-core/ayunis-core/commit/1fed8686510f63f7b1780d0dbd575f58dea0bafa))
* fix submit handlers in trial forms TASK: AYC-39 ([40d8421](https://github.com/ayunis-core/ayunis-core/commit/40d8421d3fee7886ac095c56190e1ccb40315de1))
* fix test ([8b8bb10](https://github.com/ayunis-core/ayunis-core/commit/8b8bb10a1826bf31fb940c85cf3c2828396adb05))
* fix tests ([dfc9349](https://github.com/ayunis-core/ayunis-core/commit/dfc934952044c75a8024de66b8d9304146817052))
* fix tests ([2d478f7](https://github.com/ayunis-core/ayunis-core/commit/2d478f7644a7b4b8791a2373cc038418a21cd4bc))
* fix text extraction for title set ([10ab867](https://github.com/ayunis-core/ayunis-core/commit/10ab86737491ef328b124d2568c5409dfe20f126))
* fix title set use case ([59cbc72](https://github.com/ayunis-core/ayunis-core/commit/59cbc723139e3864269b1939f3c731857fd43c9d))
* fix tool name display in chat ([24dfcb4](https://github.com/ayunis-core/ayunis-core/commit/24dfcb4148b7f7cb4a00f17a1592ff281cfa819f))
* fix translations in agent page ([cae6b98](https://github.com/ayunis-core/ayunis-core/commit/cae6b982af04eab4165f29e8635f3a618a5bf28f))
* fix type error ([d84c414](https://github.com/ayunis-core/ayunis-core/commit/d84c41450da1f6ddfcc3475ac483d6b706ec35e0))
* fix type in send email widget ([37f11f2](https://github.com/ayunis-core/ayunis-core/commit/37f11f29f9561e4cbdc8c2a562f3673debc810f1))
* fix types in chat input ([5f27140](https://github.com/ayunis-core/ayunis-core/commit/5f27140ab5357b22530b9ea3cc1bf9ddf04fc370))
* fix unassigned variables ([323626f](https://github.com/ayunis-core/ayunis-core/commit/323626f5cd9cd9e203d94e3b28cb5da20db8ac78))
* force additionalProperties false for openai AYC-000 ([#25](https://github.com/ayunis-core/ayunis-core/issues/25)) ([aef9fcb](https://github.com/ayunis-core/ayunis-core/commit/aef9fcb4e696075a87cf3465a1f6dc235aab9292))
* get source assignments with agents ([cec9585](https://github.com/ayunis-core/ayunis-core/commit/cec95851370b0ef821fb5f3c026e0fb9969bc9b0))
* handle empty sidebar after chat deletion in test ([eb13377](https://github.com/ayunis-core/ayunis-core/commit/eb1337725be92f75118939a809600eb9aaddd18d))
* i18n usage ([d69e5f3](https://github.com/ayunis-core/ayunis-core/commit/d69e5f3fb1a4bfa59c58792d0a3398e45e963a15))
* imprint in german ([8c49576](https://github.com/ayunis-core/ayunis-core/commit/8c49576dd5b1b50bd500c1b1ccbd6ef0881616ce))
* improve code execution prompt ([b9f86dd](https://github.com/ayunis-core/ayunis-core/commit/b9f86dda2623a77113650ced0a56299838f8fe46))
* improve docs ([5eadc23](https://github.com/ayunis-core/ayunis-core/commit/5eadc23a9d4e0c341cf7d493cab48a3e9fc9433a))
* improve error handling for creating permitted models ([a1dbf77](https://github.com/ayunis-core/ayunis-core/commit/a1dbf77ff21b89b98334be2c6a3ad9fe5d9f7cc7))
* improve onboarding copy ([c72ee19](https://github.com/ayunis-core/ayunis-core/commit/c72ee19f038413c5a736d44bb873451d7f76cccd))
* improve register user use case for self hosters ([8f2b0e1](https://github.com/ayunis-core/ayunis-core/commit/8f2b0e1bd8c39ed64345ffd1fe6443e9cda16afc))
* improve vector search queries ([a37f86f](https://github.com/ayunis-core/ayunis-core/commit/a37f86f807aacf1a71accf6a1ad97be32bcd38ca))
* increase max tokens of models ([ed76eb1](https://github.com/ayunis-core/ayunis-core/commit/ed76eb1359fccabf7aabc164369e356f66075c90))
* keep connection on unfocused browser tab ([27e7910](https://github.com/ayunis-core/ayunis-core/commit/27e7910bf21d118a0ad9da5225daba9d193fea9b))
* linting errors ([53fc6e9](https://github.com/ayunis-core/ayunis-core/commit/53fc6e95d8fcddb5c75ad5e6afa0872a0427caaa))
* linting errors ([2aa2ae5](https://github.com/ayunis-core/ayunis-core/commit/2aa2ae56ad18bcf67d39468b78a27a776d305ca4))
* localize auth form errors ([30388d9](https://github.com/ayunis-core/ayunis-core/commit/30388d9e290038771cd58946b8d439a2c4405f24))
* make de default language ([cff8c14](https://github.com/ayunis-core/ayunis-core/commit/cff8c14b064c10807bae28c11303e6bc0987e3ea))
* make email blacklist independent from country ([b15362f](https://github.com/ayunis-core/ayunis-core/commit/b15362f9ccfdb9b477bed2c986474920a456e7f1))
* make email check case insensitive ([5fefdb6](https://github.com/ayunis-core/ayunis-core/commit/5fefdb6942894bf349efbd72a24997450d428a3f))
* make height of textarea fixed ([76d9ff3](https://github.com/ayunis-core/ayunis-core/commit/76d9ff37971e1b28546b1c0202f9b0fdf5f301a5))
* make inviter optional ([4f67919](https://github.com/ayunis-core/ayunis-core/commit/4f679193a352ffcd60cf350bfe36c3670ae91307))
* make pw guidelines more obvious ([cbc52fc](https://github.com/ayunis-core/ayunis-core/commit/cbc52fc8e7b9f071478b19e8201afe6808cfd86f))
* make sure default is german language ([47a35a8](https://github.com/ayunis-core/ayunis-core/commit/47a35a8a412f509a30ffbc7f67deffbdd91a8c52))
* make update use case injectable ([5c57379](https://github.com/ayunis-core/ayunis-core/commit/5c57379bafde969a61ed1a1917e8583e2bcd1e86))
* minor fixes ([9eba137](https://github.com/ayunis-core/ayunis-core/commit/9eba137160c92f0e4cd009897bf44f4e753a5855))
* minor fixes ([e4675fd](https://github.com/ayunis-core/ayunis-core/commit/e4675fd4f386b9685aaf2e012c12ec1fe073df09))
* minor README changes ([9b585c7](https://github.com/ayunis-core/ayunis-core/commit/9b585c7fc2499eda65f4247a993ae28ad01efad2))
* normalize schema for response api AYC-58 ([6f60dd9](https://github.com/ayunis-core/ayunis-core/commit/6f60dd9d34c86e7b966ef800e248d8068359295a))
* only add resoning effort for gpt 5 models ([06a8f93](https://github.com/ayunis-core/ayunis-core/commit/06a8f9328cf3ef9ef3b2dc35bb5df153d0f31b09))
* only allow predefined integrations in cloud env ([2e80878](https://github.com/ayunis-core/ayunis-core/commit/2e8087893b1ad63fe98d693890018549c705ff89))
* only yield if content available and finish if stop reason ([7af284c](https://github.com/ayunis-core/ayunis-core/commit/7af284c25356bec143f7f32cb85c62070582ec52))
* postpone superadmin migration ([b5fbfa0](https://github.com/ayunis-core/ayunis-core/commit/b5fbfa0358e26a6f734e0c5b8356ec8acbdc9954))
* preserve chat message on init chat error ([3ebc0b5](https://github.com/ayunis-core/ayunis-core/commit/3ebc0b530282aaf569e2ecf34f403edea3ff7ff1))
* preserve integrations and sources on agent update AYC-53 ([5c7ff55](https://github.com/ayunis-core/ayunis-core/commit/5c7ff55642e2cc0c6ef4bb6a511ec106138274d7))
* preserve message on send error ([a95c5ee](https://github.com/ayunis-core/ayunis-core/commit/a95c5ee905598ca591278a10b9bb52c254df8915))
* properly propagate retriever errors ([40c2f82](https://github.com/ayunis-core/ayunis-core/commit/40c2f828c56c2aff74f9c15cb8a9d4849b62ce7d))
* provide internet search tool only if available ([bb03638](https://github.com/ayunis-core/ayunis-core/commit/bb0363855a831719c7eafe01b15663f88a7e1570))
* reduce thinking effort ([e24de10](https://github.com/ayunis-core/ayunis-core/commit/e24de10b4cdb4b11211964b18b77be8191bb727f))
* remove autoblocker script ([90dd704](https://github.com/ayunis-core/ayunis-core/commit/90dd704960f6ec89dd95b47872f201ff3e70b613))
* remove callbaks ([3124a67](https://github.com/ayunis-core/ayunis-core/commit/3124a674aa2f3ec04e47a55aceb373cd90eb17a6))
* remove console log ([f62be0d](https://github.com/ayunis-core/ayunis-core/commit/f62be0d964ab2f489d1f7bbdbb5e858a64b30ba0))
* remove deleted import ([f618372](https://github.com/ayunis-core/ayunis-core/commit/f6183725feb4f31b04d5fe07e8689dd1861a66c5))
* remove encrypted content in openai handler for now ([548f256](https://github.com/ayunis-core/ayunis-core/commit/548f2569b82ea774be8497f0fecaa9f68918f4b3))
* remove language detection for now ([6920124](https://github.com/ayunis-core/ayunis-core/commit/692012484dc99ca6197a0459fc941996588eb44a))
* remove logs from inference handler registry ([bed87d4](https://github.com/ayunis-core/ayunis-core/commit/bed87d4fc2994d020200550cdaa3f82ead3f4138))
* remove long links from onboarding emails ([85bfa40](https://github.com/ayunis-core/ayunis-core/commit/85bfa406442a7d4ab369103e74eb91daebe68e9e))
* remove registration controller logs ([1d4e440](https://github.com/ayunis-core/ayunis-core/commit/1d4e440b101bb8e23596d38ef868fe7549a4b28c))
* remove unnecessary log ([120855c](https://github.com/ayunis-core/ayunis-core/commit/120855ca0a4738c04712132a6419ca6246502491))
* remove unnecessary log ([11add2b](https://github.com/ayunis-core/ayunis-core/commit/11add2b02c05a9805d3a6ca3e5d099540bf76105))
* render fallback on invalid tool input in widget ([d49739f](https://github.com/ayunis-core/ayunis-core/commit/d49739fd2bc97aeef5e2987014d8764848c546fb))
* resolve testing pipeline blockers (seeding and mock handlers) ([5ab1504](https://github.com/ayunis-core/ayunis-core/commit/5ab1504ab4e63082b953fd6c322c390982850a10))
* respect all thinking responses from ollama ([98f0d85](https://github.com/ayunis-core/ayunis-core/commit/98f0d85a4684b1b7d98cd3fa4530b5f958cbda2e))
* retrieve user default model ([906b350](https://github.com/ayunis-core/ayunis-core/commit/906b350eaf2fbc2c413849875e2539036e868e35))
* revert trial create for superadmins ([5d75f23](https://github.com/ayunis-core/ayunis-core/commit/5d75f23b7d9b7924f2ffc6bb038606953b16575e))
* sanitize null bytes in sources AYC-000 ([70e7d4e](https://github.com/ayunis-core/ayunis-core/commit/70e7d4ef33c462a1448be15ed02161f656424f65))
* set inviter nullable ([02a8cc1](https://github.com/ayunis-core/ayunis-core/commit/02a8cc19fbd2def103f6cebc8219d31d8e6e11af))
* show error message for invite accept errors ([b93ed67](https://github.com/ayunis-core/ayunis-core/commit/b93ed67765d29c24db3e5b7a51cb4dd02242b191))
* show password hint on invalid pw ([6e0931a](https://github.com/ayunis-core/ayunis-core/commit/6e0931a1fb429b913aa4e6755bec8d9648b7b57d))
* show specific error when deleting default model ([#58](https://github.com/ayunis-core/ayunis-core/issues/58)) ([b6ac11b](https://github.com/ayunis-core/ayunis-core/commit/b6ac11b7c56d7a00e180f29f6d5ce55eac80b7dc))
* switch to stateless SSE without session ([8287628](https://github.com/ayunis-core/ayunis-core/commit/82876283b0d941c5de1ce98e4edfdedd764a60ac))
* tell model if tool use was invalid instead of erroring out ([2133127](https://github.com/ayunis-core/ayunis-core/commit/2133127bae0b2655c4acf63bb4cbacef52aab564))
* thread sorting after pagination ([#61](https://github.com/ayunis-core/ayunis-core/issues/61)) ([b275bf0](https://github.com/ayunis-core/ayunis-core/commit/b275bf03dc20c39b78f6f5930d0f2d4f28073bf3))
* Update CMD to point to correct main.js location ([16f063c](https://github.com/ayunis-core/ayunis-core/commit/16f063cfe9ac1568a002ec5c1feeaa6ce642d873))
* update Cypress selectors for model dropdown ([447014a](https://github.com/ayunis-core/ayunis-core/commit/447014a5bf36157a0eae1cfb392fff66ce2f0593))
* update data privacy link. ([29f5cdc](https://github.com/ayunis-core/ayunis-core/commit/29f5cdce193ce6327584063574f99868596158da))
* update key assignment in BarChartWidget and LineChartWidget for unique identification ([66ff119](https://github.com/ayunis-core/ayunis-core/commit/66ff119ed135ec74d8abc61aca45989e4ca8927c))
* update openapi schema AYC-000 ([fbc3d85](https://github.com/ayunis-core/ayunis-core/commit/fbc3d857f59ce394175adf7519cf6cf2d626339d))
* update thread list after delete ([313d47a](https://github.com/ayunis-core/ayunis-core/commit/313d47af90c667a2f2fca3a8c69e2f134e025810))
* various improvements ([d5ccb76](https://github.com/ayunis-core/ayunis-core/commit/d5ccb76067dc34730828ddb07ceee8c2971f8635))
* various small improvements ([cc5c73a](https://github.com/ayunis-core/ayunis-core/commit/cc5c73ac1ec3b4b9a7f1f013a0460f7e79c7331a))


### Code Refactoring

* extract model selection in separate function ([660e340](https://github.com/ayunis-core/ayunis-core/commit/660e34078f4be7ef37100d51726100edde2ce365))
* Improve code structure ([b13e0df](https://github.com/ayunis-core/ayunis-core/commit/b13e0df79b884d46be3d727636a55d48215d523b))
* Improve rename thread dialog focus behavior ([#50](https://github.com/ayunis-core/ayunis-core/issues/50)) ([8e68388](https://github.com/ayunis-core/ayunis-core/commit/8e683888a3fb6628842fdc7fd0d514fd98e4da1d))
* Improve tool parameter validation and error handling ([#40](https://github.com/ayunis-core/ayunis-core/issues/40)) ([2453f15](https://github.com/ayunis-core/ayunis-core/commit/2453f15925186fb016932b987e8d078240835162))
* remove unused Label import in PasswordSettingsPage ([495a115](https://github.com/ayunis-core/ayunis-core/commit/495a1155626dd5fcf47d663ae95874c9be2ab88d))
* remove unused Label import in PasswordSettingsPage ([bec16c4](https://github.com/ayunis-core/ayunis-core/commit/bec16c4a0cc45d903d86ef0f630a84333c72c8ca))
* split sources into text vs data ([10dac72](https://github.com/ayunis-core/ayunis-core/commit/10dac72a4d57890d4240acdbead9d5bcdd5f4eae))
* split trial and subscription functionality into separate modules TASK: AYC-39 ([3584faa](https://github.com/ayunis-core/ayunis-core/commit/3584faa6b685eabf71e0d0ae2f5940c3d8862dc5))
* stream response before generating title ([9b0032b](https://github.com/ayunis-core/ayunis-core/commit/9b0032b0f0f67eafa42ea168d4d040145b7e11b5))
* streamline chart data transformation and remove unused chart types from localization files. ([f9d4825](https://github.com/ayunis-core/ayunis-core/commit/f9d4825edb85c5f489783d34fb4c74f694fe8da3))
* **ui:** use ayunis registry for shadcn components. TASK: LOC-11061 ([#55](https://github.com/ayunis-core/ayunis-core/issues/55)) ([50008c3](https://github.com/ayunis-core/ayunis-core/commit/50008c3c42e6cf0586489deadd9b8c72be946447))


### Documentation

* Add mcp integration docs ([3309e92](https://github.com/ayunis-core/ayunis-core/commit/3309e922ec88005f40c9e43a9e5c4a2ffc02790a))
* Add tickets for mcp integration ([3c6a3d4](https://github.com/ayunis-core/ayunis-core/commit/3c6a3d48ff03d49c26abe829b38dea5c763d26ea))
* add tickets PR7-009 and PR7-010 for application-level test failures ([8084ed1](https://github.com/ayunis-core/ayunis-core/commit/8084ed12a0923f54d63578cf11685a49d62eea50))
* update tickets to reflect resolution of PR7-009 and PR7-010 ([2f86fae](https://github.com/ayunis-core/ayunis-core/commit/2f86faea1b8bc521a1ef31d5f238d3fcc0a49628))


### Miscellaneous

* add Husky for Git hooks and update project configuration. TASK: AYC-36 ([07206b2](https://github.com/ayunis-core/ayunis-core/commit/07206b24f92a0d7a8846688071e7bb81c678eed1))
* update mistral sdk ([53c5f01](https://github.com/ayunis-core/ayunis-core/commit/53c5f01d2a1d4c3375a427fbcfc2ea996ebd926b))
* update packages ([7cfccd3](https://github.com/ayunis-core/ayunis-core/commit/7cfccd38bf76ff7b1a7f31051432aea0d46b707a))
* update pg ([8275ad4](https://github.com/ayunis-core/ayunis-core/commit/8275ad4affe621a02fa2a840d112c000e3c4a5ea))


### CI/CD

* add release please and auto deploy ([#69](https://github.com/ayunis-core/ayunis-core/issues/69)) ([422412a](https://github.com/ayunis-core/ayunis-core/commit/422412a5456ec38cd93fcea038a3660d678a017a))
* add slack notification after prod deploy AYC-000 ([#72](https://github.com/ayunis-core/ayunis-core/issues/72)) ([861992d](https://github.com/ayunis-core/ayunis-core/commit/861992d17cd290fb900d3afd398fd2d730e4269e))

## Changelog
