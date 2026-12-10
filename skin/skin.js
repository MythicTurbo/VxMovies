/* VxMovies skin: runs on every cinejoy page inside the VxMovies apps (Fire TV, phone and Windows).
 * - Swaps the site's logo and wordmark for VxMovies ones and renames "Cinejoy" to "VxMovies".
 * - Recolours the site's theme (its --theme-* variables and any green in its stylesheets) to the
 *   VxMovies palette: near-black neutrals with a red accent. Works for every theme the site offers,
 *   because it transforms colours instead of hard-coding them.
 * Built into skin.js by build_skin.py, which fills in the two logo images. */
(function () {
  'use strict';
  if (window.__vxSkin || !/(^|\.)cinejoy\.pk$/i.test(location.hostname)) return; // site pages only, not player frames
  window.__vxSkin = true;

  var LOGO = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9Ii0zOS43IC0zNC42IDkyLjAgNjkuMSI+PG1hc2sgaWQ9InZ4bSI+PHJlY3QgeD0iLTk5OTkiIHk9Ii05OTk5IiB3aWR0aD0iOTk5OTkiIGhlaWdodD0iOTk5OTkiIGZpbGw9IiNmZmYiLz48cGF0aCBkPSJNLTEwLjEsLTE5LjFMLTEwLjksLTIwLjVMLTExLjQsLTIyLjFMLTExLjcsLTIzLjdMLTExLjYsLTI1LjNMLTExLjIsLTI2LjlMLTEwLjUsLTI4LjRMLTkuNSwtMjkuN0wtOC4zLC0zMC45TC02LjksLTMxLjdMLTUuNCwtMzIuM0wtMy44LC0zMi42TC0yLjEsLTMyLjVMLTAuNSwtMzIuMkwxLjAsLTMxLjVMNDYuNywtNi4xTDQ3LjYsLTUuNUw0OC40LC00LjhMNDkuMCwtNC4wTDQ5LjYsLTMuMUw1MC4wLC0yLjFMNTAuMiwtMS4xTDUwLjMsMC4wTDUwLjIsMS4xTDUwLjAsMi4xTDQ5LjYsMy4xTDQ5LjAsNC4wTDQ4LjQsNC44TDQ3LjYsNS41TDQ2LjcsNi4xTDEuMCwzMS41TC0wLjUsMzIuMkwtMi4xLDMyLjVMLTMuOCwzMi42TC01LjQsMzIuM0wtNi45LDMxLjdMLTguMywzMC45TC05LjUsMjkuN0wtMTAuNSwyOC40TC0xMS4yLDI2LjlMLTExLjYsMjUuM0wtMTEuNywyMy43TC0xMS40LDIyLjFMLTEwLjksMjAuNUwtMTAuMSwxOS4xTDIuMiwyLjBMMi40LDEuOEwyLjUsMS41TDIuNywxLjJMMi44LDAuOUwyLjgsMC42TDIuOSwwLjNMMi45LDAuMEwyLjksLTAuM0wyLjgsLTAuNkwyLjgsLTAuOUwyLjcsLTEuMkwyLjUsLTEuNUwyLjQsLTEuOEwyLjIsLTIuMFoiIGZpbGw9IiMwMDAiIHN0cm9rZT0iIzAwMCIgc3Ryb2tlLXdpZHRoPSI3LjUiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48L21hc2s+PHBhdGggZD0iTS0zNi4xLC0xOS4xTC0zNi45LC0yMC41TC0zNy40LC0yMi4xTC0zNy43LC0yMy43TC0zNy42LC0yNS4zTC0zNy4yLC0yNi45TC0zNi41LC0yOC40TC0zNS41LC0yOS43TC0zNC4zLC0zMC45TC0zMi45LC0zMS43TC0zMS40LC0zMi4zTC0yOS44LC0zMi42TC0yOC4xLC0zMi41TC0yNi41LC0zMi4yTC0yNS4wLC0zMS41TDIwLjcsLTYuMUwyMS42LC01LjVMMjIuNCwtNC44TDIzLjAsLTQuMEwyMy42LC0zLjFMMjQuMCwtMi4xTDI0LjIsLTEuMUwyNC4zLDAuMEwyNC4yLDEuMUwyNC4wLDIuMUwyMy42LDMuMUwyMy4wLDQuMEwyMi40LDQuOEwyMS42LDUuNUwyMC43LDYuMUwtMjUuMCwzMS41TC0yNi41LDMyLjJMLTI4LjEsMzIuNUwtMjkuOCwzMi42TC0zMS40LDMyLjNMLTMyLjksMzEuN0wtMzQuMywzMC45TC0zNS41LDI5LjdMLTM2LjUsMjguNEwtMzcuMiwyNi45TC0zNy42LDI1LjNMLTM3LjcsMjMuN0wtMzcuNCwyMi4xTC0zNi45LDIwLjVMLTM2LjEsMTkuMUwtMjMuOCwyLjBMLTIzLjYsMS44TC0yMy41LDEuNUwtMjMuMywxLjJMLTIzLjIsMC45TC0yMy4yLDAuNkwtMjMuMSwwLjNMLTIzLjEsLTAuMEwtMjMuMSwtMC4zTC0yMy4yLC0wLjZMLTIzLjIsLTAuOUwtMjMuMywtMS4yTC0yMy41LC0xLjVMLTIzLjYsLTEuOEwtMjMuOCwtMi4wWiIgZmlsbD0iIzk2MUExNCIgbWFzaz0idXJsKCN2eG0pIi8+PHBhdGggZD0iTS0xMC4xLC0xOS4xTC0xMC45LC0yMC41TC0xMS40LC0yMi4xTC0xMS43LC0yMy43TC0xMS42LC0yNS4zTC0xMS4yLC0yNi45TC0xMC41LC0yOC40TC05LjUsLTI5LjdMLTguMywtMzAuOUwtNi45LC0zMS43TC01LjQsLTMyLjNMLTMuOCwtMzIuNkwtMi4xLC0zMi41TC0wLjUsLTMyLjJMMS4wLC0zMS41TDQ2LjcsLTYuMUw0Ny42LC01LjVMNDguNCwtNC44TDQ5LjAsLTQuMEw0OS42LC0zLjFMNTAuMCwtMi4xTDUwLjIsLTEuMUw1MC4zLDAuMEw1MC4yLDEuMUw1MC4wLDIuMUw0OS42LDMuMUw0OS4wLDQuMEw0OC40LDQuOEw0Ny42LDUuNUw0Ni43LDYuMUwxLjAsMzEuNUwtMC41LDMyLjJMLTIuMSwzMi41TC0zLjgsMzIuNkwtNS40LDMyLjNMLTYuOSwzMS43TC04LjMsMzAuOUwtOS41LDI5LjdMLTEwLjUsMjguNEwtMTEuMiwyNi45TC0xMS42LDI1LjNMLTExLjcsMjMuN0wtMTEuNCwyMi4xTC0xMC45LDIwLjVMLTEwLjEsMTkuMUwyLjIsMi4wTDIuNCwxLjhMMi41LDEuNUwyLjcsMS4yTDIuOCwwLjlMMi44LDAuNkwyLjksMC4zTDIuOSwwLjBMMi45LC0wLjNMMi44LC0wLjZMMi44LC0wLjlMMi43LC0xLjJMMi41LC0xLjVMMi40LC0xLjhMMi4yLC0yLjBaIiBmaWxsPSIjRkYzRDJFIi8+PC9zdmc+';
  var WORD = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9Ii0yIC03My4wIDM1MC44IDk3LjAiPjxwYXRoIGQ9Ik0xOC41NzkxMDE1NjI1IDAuMCAwLjIxOTcyNjU2MjUgLTcwLjk5NjA5Mzc1SDEzLjUyNTM5MDYyNUwyNC40NjI4OTA2MjUgLTIyLjgwMjczNDM3NUwzNS40MDAzOTA2MjUgLTcwLjk5NjA5Mzc1SDQ4LjcwNjA1NDY4NzVMMzAuMzQ2Njc5Njg3NSAwLjBaIiBmaWxsPSIjRkYzRDJFIi8+PHBhdGggZD0iTTc3LjQ5MjE4NzUgMC4wIDY1Ljg5NTUwNzgxMjUgLTIxLjk3MjY1NjI1IDQ5LjQ4OTI1NzgxMjUgLTUwLjY4MzU5Mzc1SDYzLjIwOTk2MDkzNzVMNzMuNzMyNDIxODc1IC0yOS4xMDE1NjI1TDkxLjE2NDA2MjUgMC4wWk00OC42ODM1OTM3NSAwLjAgNjUuMjExOTE0MDYyNSAtMjguMDI3MzQzNzUgNzEuOTc0NjA5Mzc1IC0xOC42MDM1MTU2MjUgNjIuMTExMzI4MTI1IDAuMFpNNzUuMDI2MzY3MTg3NSAtMjMuMjkxMDE1NjI1IDY4LjYyOTg4MjgxMjUgLTMyLjk4MzM5ODQzNzUgNzYuNjYyMTA5Mzc1IC01MC42ODM1OTM3NUg5MC4zODI4MTI1WiIgZmlsbD0iI0ZGM0QyRSIvPjxwYXRoIGQ9Ik0xMjMuNzgzMjAzMTI1IC0yNy43ODMyMDMxMjUgMTM2LjU3NjE3MTg3NSAtNzAuOTk2MDkzNzVIMTUxLjA1MzcxMDkzNzVWMC4wSDEzOS41NzkxMDE1NjI1Vi01Mi4zNDM3NUwxNDAuMTg5NDUzMTI1IC00OS4yMTg3NUwxMjguMjUwOTc2NTYyNSAtMTAuMjI5NDkyMTg3NUgxMTkuMzE1NDI5Njg3NUwxMDcuMzc2OTUzMTI1IC00OC4yNDIxODc1TDEwOC4xMDkzNzUgLTUyLjM0Mzc1VjAuMEg5Ni41MTI2OTUzMTI1Vi03MC45OTYwOTM3NUgxMTEuMTM2NzE4NzVaIiBmaWxsPSIjRjRGMkVFIi8+PHBhdGggZD0iTTE3OC4yNDA3MjI2NTYyNSAwLjczMjQyMTg3NVExNjkuNDM3ODU1OTQzMzQxMSAwLjczMjQyMTg3NSAxNjQuNTY4MDQ5MDY1NDIwNTUgLTMuOTc0MTQ0ODU5NjUxNTQ5UTE1OS42OTgyNDIxODc1IC04LjY4MDcxMTU5NDMwMzA5OCAxNTkuNjk4MjQyMTg3NSAtMTcuMjExOTE0MDYyNVYtMzMuNzg5MDYyNVExNTkuNjk4MjQyMTg3NSAtNDIuMjQ2NjUwODQ5NDEyNzUgMTY0LjU2ODA0OTA2NTQyMDU1IC00Ni44Njc5NTQzMzA5NTYzOFExNjkuNDM3ODU1OTQzMzQxMSAtNTEuNDg5MjU3ODEyNSAxNzguMjQwNzIyNjU2MjUgLTUxLjQ4OTI1NzgxMjVRMTg3LjA0MzU4OTM2OTE1ODkgLTUxLjQ4OTI1NzgxMjUgMTkxLjkwMTE4OTIxNTgyOTQ1IC00Ni44Njc5NTQzMzA5NTYzOFExOTYuNzU4Nzg5MDYyNSAtNDIuMjQ2NjUwODQ5NDEyNzUgMTk2Ljc1ODc4OTA2MjUgLTMzLjc4OTA2MjVWLTE3LjA2NTQyOTY4NzVRMTk2Ljc1ODc4OTA2MjUgLTguNTgzNDczMjU2NTQyMzE2IDE5MS45MDExODkyMTU4Mjk0NSAtMy45MjU1MjU2OTA3NzExNThRMTg3LjA0MzU4OTM2OTE1ODkgMC43MzI0MjE4NzUgMTc4LjI0MDcyMjY1NjI1IDAuNzMyNDIxODc1Wk0xNzguMjI3NjMwNTIzMDM2MjUgLTExLjE1NzIyNjU2MjVRMTgxLjAxMTcxODc1IC0xMS4xNTcyMjY1NjI1IDE4Mi41NDk4MDQ2ODc1IC0xMi44MzcxNTM0MTYwNTM5MjNRMTg0LjA4Nzg5MDYyNSAtMTQuNTE3MDgwMjY5NjA3ODQ0IDE4NC4wODc4OTA2MjUgLTE3LjU3ODEyNVYtMzMuMzI1MTk1MzEyNVExODQuMDg3ODkwNjI1IC0zNi4zMDM3MTA5Mzc1IDE4Mi41NDk4MDQ2ODc1IC0zNy45NjM4NjcxODc1UTE4MS4wMTE3MTg3NSAtMzkuNjI0MDIzNDM3NSAxNzguMjI3NjMwNTIzMDM2MjUgLTM5LjYyNDAyMzQzNzVRMTc1LjQ4MjMzOTI2NTQ4MzM4IC0zOS42MjQwMjM0Mzc1IDE3My45MjU3Mzk5NDUyNDE2NyAtMzcuOTYzODY3MTg3NVExNzIuMzY5MTQwNjI1IC0zNi4zMDM3MTA5Mzc1IDE3Mi4zNjkxNDA2MjUgLTMzLjMyNTE5NTMxMjVWLTE3LjU3ODEyNVExNzIuMzY5MTQwNjI1IC0xNC41MTcwODAyNjk2MDc4NDQgMTczLjkyNTczOTk0NTI0MTY3IC0xMi44MzcxNTM0MTYwNTM5MjNRMTc1LjQ4MjMzOTI2NTQ4MzM4IC0xMS4xNTcyMjY1NjI1IDE3OC4yMjc2MzA1MjMwMzYyNSAtMTEuMTU3MjI2NTYyNVoiIGZpbGw9IiNGNEYyRUUiLz48cGF0aCBkPSJNMjIxLjY2MzA4NTkzNzUgLTE4LjA0MTk5MjE4NzUgMjI5LjkzOTQ1MzEyNSAtNTAuNjgzNTkzNzVIMjQyLjUxMjY5NTMxMjVMMjI2LjM3NSAwLjBIMjE2Ljk1MTE3MTg3NUwyMDAuNzY0NjQ4NDM3NSAtNTAuNjgzNTkzNzVIMjEzLjMxMzQ3NjU2MjVaIiBmaWxsPSIjRjRGMkVFIi8+PHBhdGggZD0iTTI0Ni42ODk0NTMxMjUgLTU4LjMwMDc4MTI1Vi03MC45OTYwOTM3NUgyNTkuNDMzNTkzNzVWLTU4LjMwMDc4MTI1Wk0yNDYuNjg5NDUzMTI1IDAuMFYtNTAuNjgzNTkzNzVIMjU5LjQzMzU5Mzc1VjAuMFoiIGZpbGw9IiNGNEYyRUUiLz48cGF0aCBkPSJNMjg2LjMzOTk0ODA3Mzc0MyAwLjczMjQyMTg3NVEyNzcuMDMwMDA5MTg2MzEwOSAwLjczMjQyMTg3NSAyNzEuODg2NzU5MTEzNDA3MSAtNC4yNzc2NDIyMDIzODAwOTZRMjY2Ljc0MzUwOTA0MDUwMzMgLTkuMjg3NzA2Mjc5NzYwMTkyIDI2Ni43NDM1MDkwNDA1MDMzIC0xOC40MTY0Mjc2NjgxNTgzNjNWLTMxLjQwMDQ2NjI0MTkwMDRRMjY2Ljc0MzUwOTA0MDUwMzMgLTQwLjk3ODk1NTY3NzMyNjMgMjcxLjcyMTU1ODkwMzk1MTg2IC00Ni4yMzAwMzY2OTk1NTY3NlEyNzYuNjk5NjA4NzY3NDAwNCAtNTEuNDgxMTE3NzIxNzg3MjMgMjg1LjcwOTI0NTA0MjQ1NzYgLTUxLjQ4MTExNzcyMTc4NzIzUTI5NC40OTI1NDUzMzQwNTU2IC01MS40ODExMTc3MjE3ODcyMyAyOTkuMzM1NTQ1Njg4MDQ3ODMgLTQ1LjY5OTAxNTgzMzIzOTk4UTMwNC4xNzg1NDYwNDIwNDAwNyAtMzkuOTE2OTEzOTQ0NjkyNzMgMzA0LjE3ODU0NjA0MjA0MDA3IC0yOS4zNDE0OTAyNTUzMDkxODJWLTIwLjQ4NzQ1MjMzNzU2OTM0OEgyNzUuOTcyMDEzNDg3ODUxMVYtMjkuNDQzMzQ4MTk3MzQ3ODE3SDI5Mi4yMDc1MTI4NDIzMjA0TDI5Mi4yMDc1MTQwODM5NDQ4MyAtMzMuMDYwNjM5ODc5MTkwOTFRMjkyLjIxNTY1NTQxNTUyNDA1IC0zNi4zMTk5NDE0NDEwNjA5NiAyOTAuMzg0NTgwMjM2NjcyNCAtMzguMTgxNTI3Njc4NTYxNjlRMjg4LjU1MzUwNTA1NzgyMDc2IC00MC4wNDMxMTM5MTYwNjI0MiAyODUuNzA5MjQ1MDQyNDU3NiAtNDAuMDQzMTEzOTE2MDYyNDJRMjgyLjM5MTkxMTgwMzU4NzA1IC00MC4wNDMxMTM5MTYwNjI0MiAyODAuNTQ5MTU4ODM5MzY0MzQgLTM3LjkyNzIxMDA3NzE2NTUyNlEyNzguNzA2NDA1ODc1MTQxNiAtMzUuODExMzA2MjM4MjY4NjM1IDI3OC43MDY0MDU4NzUxNDE2IC0zMS45NDk3ODA3ODUzMzQ3MDNWLTE4LjExNTMyMTMxMTQ1MjUyUTI3OC43MDY0MDU4NzUxNDE2IC0xNC40Njk0NTExMzM2NTg3NCAyODAuNjE2MjY3MTUzMzA1OTYgLTEyLjQ4NzgyMzM5NjUwODM4MlEyODIuNTI2MTI4NDMxNDcwMyAtMTAuNTA2MTk1NjU5MzU4MDI2IDI4Ni4wMzg4NDc5MjY2NzU1IC0xMC41MDYxOTU2NTkzNTgwMjZRMjg4LjU5NDE5MDYwODEwMTAzIC0xMC41MDYxOTU2NTkzNTgwMjYgMjkwLjM0Nzk1NDc5Njg1NzggLTExLjc5ODEyMTQ3MTk0OTExM1EyOTIuMTAxNzE4OTg1NjE0NSAtMTMuMDkwMDQ3Mjg0NTQwMjAxIDI5Mi45MDMzNDY1MzUzMzU3IC0xNS42MjEwMDMyMjI5OTM5MTVMMzAzLjU5MjU5MTE1NDc0OTYgLTExLjU5NjU2NjY3MDExMTcyNFEzMDIuMTIzNjIxNDcxNTExMyAtNS40ODQ5NzE4MDk5MTU3MTMgMjk3LjcyMDkzODMzMjMzNDEgLTIuMzc2Mjc0OTY3NDU3ODU2NVEyOTMuMzE4MjU1MTkzMTU2OSAwLjczMjQyMTg3NSAyODYuMzM5OTQ4MDczNzQzIDAuNzMyNDIxODc1WiIgZmlsbD0iI0Y0RjJFRSIvPjxwYXRoIGQ9Ik0zMjguMDE2NjY3Mzg5MDYyNjYgMC43MzI0MjE4NzVRMzIwLjMxODEyMTIwNzc3ODc0IDAuNzMyNDIxODc1IDMxNS4xNDg0MTk1NjU4NzkzIC0yLjUwNDQ0MjI3NTM0ODkxOFEzMDkuOTc4NzE3OTIzOTc5ODQgLTUuNzQxMzA2NDI1Njk3ODM2IDMwOC4zMjY2MzQ2OTk1Mzc1IC0xMS41NzYyMDY1MDc2ODEwN0wzMTguNjU3ODAyMjYyNTI1OSAtMTYuOTE0OTk0NDg1NDUzMDY4UTMyMC4xNTUyNjEwMjA0OTc0IC0xNC4wMTM3NDE0MTk2MTM5NDMgMzIyLjgwMjIwMjA3Njc5ODUgLTEyLjQ0NTExMjc1NjczNTA3MVEzMjUuNDQ5MTQzMTMzMDk5NiAtMTAuODc2NDg0MDkzODU2MTk5IDMyOC43NDUwNjY0MDgzOTQ4NSAtMTAuODc2NDg0MDkzODU2MTk5UTMzMS43ODA1NTY0NjEwMiAtMTAuODc2NDg0MDkzODU2MTk5IDMzMy41MDk4OTEwNjM5MzkgLTEyLjAyMzk0MTkyNjUzNzAzOFEzMzUuMjM5MjI1NjY2ODU3OSAtMTMuMTcxMzk5NzU5MjE3ODc3IDMzNS4yMzkyMjU2NjY4NTc5IC0xNS4wNzk3NjU0Mzc1NzA4UTMzNS4yMzkyMjU2NjY4NTc5IC0xNy4xOTU2NTQ5OTM5OTYzNSAzMzMuNzExMzA0OTA3Mjg5NyAtMTguMjA4ODM0MjQwOTIzNzJRMzMyLjE4MzM4NDE0NzcyMTQgLTE5LjIyMjAxMzQ4Nzg1MTA5MyAzMjkuNzU0MTc0OTkzMzIyNyAtMTkuNzcxMzIyNDQyNDU5MzA4UTMyNy4zMjQ5NjU4Mzg5MjM5NiAtMjAuMzIwNjMxMzk3MDY3NTIgMzI0LjUzMzYxMzkyOTU2NTk0IC0yMS4wMDgyODc3NDA3ODIxMjNRMzIxLjk0MTYzNzExMzkyMjUgLTIxLjY0MzA0NzE1NjE0Mzc5OCAzMTkuMzc4MTQ2MjY4OTUxMiAtMjIuNTIxOTQ3ODE3MzE3NzFRMzE2LjgxNDY1NTQyMzk3OTg0IC0yMy40MDA4NDg0Nzg0OTE2MTggMzE0LjY5NDY4ODk5MTM2ODM3IC0yNC45MzY4OTc1MzAzMDgyMjZRMzEyLjU3NDcyMjU1ODc1NjgzIC0yNi40NzI5NDY1ODIxMjQ4MzQgMzExLjI5Mjk3NjgyNTg2NSAtMjkuMTAzNTY1MjMxOTE0NjE1UTMxMC4wMTEyMzEwOTI5NzMzIC0zMS43MzQxODM4ODE3MDQzOTMgMzEwLjAxMTIzMTA5Mjk3MzMgLTM1LjkwMDg2NTg2NTc4MjEyUTMxMC4wMTEyMzEwOTI5NzMzIC00My4xMzU1NzcxNTAxNDAxNSAzMTQuNzkwMjk5MDQxMjI3NSAtNDcuMzA4MzQ3NDM1OTYzNjlRMzE5LjU2OTM2Njk4OTQ4MTcgLTUxLjQ4MTExNzcyMTc4NzIzIDMyNy44MjEzNjEwOTg3MDEgLTUxLjQ4MTExNzcyMTc4NzIzUTMzNC44NDg1MTM3MzA0MDU0IC01MS40ODExMTc3MjE3ODcyMyAzMzkuNjExMzEwMTkwODc5MyAtNDguNDA0OTc3NTE2NTQ5MDc0UTM0NC4zNzQxMDY2NTEzNTMyIC00NS4zMjg4MzczMTEzMTA5MiAzNDYuMDU4NzQ0MDI5MDA4MjcgLTM5Ljc0NjIxNTQ2MTAzMzUzTDMzNS43OTY3NTIzMzQxNzM5NiAtMzQuNjU1NjQ5MzMwODkxMDk0UTMzNC41NDM0NDkxMDM3MjggLTM3LjE0NTkyODQxMTk1MTc1IDMzMi40Mjc1Mjc4Nzc1NDA1NyAtMzguNTIzMzEzMzc4MTgzNTQ1UTMzMC4zMTE2MDY2NTEzNTMyIC0zOS45MDA2OTgzNDQ0MTUzNCAzMjcuNjU4NTk2NTQyMjc1NDYgLTM5LjkwMDY5ODM0NDQxNTM0UTMyNC44NzUzNjQ4NTIzMzI4IC0zOS45MDA2OTgzNDQ0MTUzNCAzMjMuMjcwMTI1MDI5MDc4NiAtMzguODUyOTMwNTQyNTk4NzNRMzIxLjY2NDg4NTIwNTgyNDM2IC0zNy44MDUxNjI3NDA3ODIxMiAzMjEuNjY0ODg1MjA1ODI0MzYgLTM2LjAzMTA3NjI2ODk5NDg5NFEzMjEuNjY0ODg1MjA1ODI0MzYgLTM0LjI3NzMzNzU0MDM2MTY4IDMyMi45OTEzODcxNTU1NDQxIC0zMy4zMTcwNTgzMjY2MDYzODZRMzI0LjMxNzg4OTEwNTI2MzggLTMyLjM1Njc3OTExMjg1MTEgMzI2LjQ5MDc0OTM2MTQwOTAzIC0zMS44MDMzOTgyNTAwNzA4UTMyOC42NjM2MDk2MTc1NTQzIC0zMS4yNTAwMTczODcyOTA1IDMzMS4xNDk3ODc2MDg0NzggLTMwLjcyNTExOTM5MDM2MzEzM1EzMzMuODYzODMxMDEwOTkwMDUgLTMwLjE1MTM5MzI2ODQzNTc1NCAzMzYuNjM0ODQzMjUwMDI3MSAtMjkuMzc0MjE3NjYwNjE0NzY4UTMzOS40MDU4NTU0ODkwNjQxNSAtMjguNTk3MDQyMDUyNzkzNzgyIDM0MS43MTI5OTc0MzU3ODIwMyAtMjcuMDY3MDk2MjA2MDA2NTUzUTM0NC4wMjAxMzkzODI0OTk5IC0yNS41MzcxNTAzNTkyMTkzMyAzNDUuNDE3ODUyMjIyODYyMyAtMjIuNzIxMzg5OTc2MTg3Mzk2UTM0Ni44MTU1NjUwNjMyMjQ3IC0xOS45MDU2Mjk1OTMxNTU0NiAzNDYuODE1NTY1MDYzMjI0NyAtMTUuMjgzMjIwNTEyMjkwNTA1UTM0Ni44MTU1NjUwNjMyMjQ3IC03Ljg3MzUzOTUwMzA3MjYyNSAzNDEuNzk0MzkwODkxNjQ2OTcgLTMuNTcwNTU4ODE0MDM2MzEyN1EzMzYuNzczMjE2NzIwMDY5MjMgMC43MzI0MjE4NzUgMzI4LjAxNjY2NzM4OTA2MjY2IDAuNzMyNDIxODc1WiIgZmlsbD0iI0Y0RjJFRSIvPjwvc3ZnPg==';
  var NAME = 'VxMovies';
  var BG = '#0b0b0f';

  /* ---------- colour transform ---------- */

  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }

  function toRgb(h, s, l) {
    function f(n) {
      var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    }
    return [f(0), f(8), f(4)];
  }

  // Greens become VxMovies red, the site's purple/blue greys become neutral greys,
  // and near-black tints become a clean near-black.
  function remap(r, g, b) {
    var hsl = toHsl(r, g, b), h = hsl[0], s = hsl[1], l = hsl[2];
    if (l < 0.11 && s > 0.15) return toRgb(240, 0.12, Math.max(l, 0.035));
    if (h >= 65 && h <= 175 && s >= 0.25) return toRgb(4, Math.max(0.78, Math.min(1, s)), Math.min(l, 0.7));
    // The site's purple accents become red too; its muted purple-greys become neutral greys.
    if (h >= 195 && h <= 320 && s >= 0.27 && l > 0.2) return toRgb(4, Math.max(0.72, s), Math.min(l, 0.62));
    if (h >= 195 && h <= 320 && s >= 0.06) return toRgb(240, Math.min(s, 0.07), l);
    return null;
  }

  function hex2(n) { return (n < 16 ? '0' : '') + n.toString(16); }

  var COLOR = /#([0-9a-f]{3,8})\b|rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)/gi;

  function recolor(value) {
    return value.replace(COLOR, function (m, hx, r, g, b, a, at, whole) {
      var c, alpha = null;
      if (hx) {
        if (whole.charAt(at - 1) === '(') return m; // url(#id), not a colour
        if (hx.length === 3 || hx.length === 4) hx = hx.replace(/./g, '$&$&');
        if (hx.length !== 6 && hx.length !== 8) return m;
        c = [parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16)];
        if (hx.length === 8) alpha = hex2(parseInt(hx.slice(6, 8), 16));
        var n = remap(c[0], c[1], c[2]);
        return n ? '#' + hex2(n[0]) + hex2(n[1]) + hex2(n[2]) + (alpha || '') : m;
      }
      var n2 = remap(+r, +g, +b);
      if (!n2) return m;
      return a != null ? 'rgba(' + n2.join(', ') + ', ' + a + ')' : 'rgb(' + n2.join(', ') + ')';
    });
  }

  /* ---------- styles ---------- */

  function styleEl(id) {
    var el = document.getElementById(id);
    if (!el) { el = document.createElement('style'); el.id = id; }
    return el;
  }

  var themeStyle = styleEl('vx-theme');
  var fixStyle = styleEl('vx-fix');
  var baseStyle = styleEl('vx-base');
  baseStyle.textContent =
    'html,body{background-color:' + BG + '}' +
    // Seasonal decorations built into the site: menu-bar lights, snowfall, snow caps, the footer's winter scene.
    '.notice-panel,div:has(>div>.notice-panel),.santa-hat,.lights,.snowfall,.eaves,svg:has(>g.bulb),span.cap>svg,[class*="xmas"],[class*="snow"]{display:none!important}' +
    '.vx-hidden{display:none!important}' +
    // A premium, minimal background in place of the animated liquid swirl: near-black with a faint red light.
    '.liquid-bg canvas{display:none!important}' +
    '.liquid-bg{background:radial-gradient(70% 55% at 12% -8%,rgba(255,61,46,.13),rgba(255,61,46,0) 70%),' +
    'radial-gradient(60% 45% at 100% 0%,rgba(255,255,255,.04),rgba(255,255,255,0) 70%),' +
    'linear-gradient(180deg,#0e0e13 0%,#0b0b0f 45%,#09090c 100%)!important}' +
    // the animated green glow behind the sign-in box is a canvas: turn it red
    '.login-banner{filter:hue-rotate(-105deg) saturate(1.15)}' +
    'img.vx-logo{object-fit:contain}' +
    '@keyframes vx-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.9);opacity:.75}}' +
    '.vx-loading{width:96px;height:auto;animation:vx-pulse 1.4s ease-in-out infinite}' +
    '::selection{background:#ff3d2e;color:#fff}' +
    // App feel: no text highlighting or image dragging, except where you type.
    '*{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none}' +
    'input,textarea,[contenteditable]:not([contenteditable="false"]),[contenteditable]:not([contenteditable="false"]) *' +
    '{-webkit-user-select:text!important;user-select:text!important}' +
    'img,a{-webkit-user-drag:none}' +
    '.scroll-to-top-btn{border-color:#ff3d2e!important}';

  // Keep our styles last in <head> so they win ties with stylesheets the site adds later.
  function keepLast() {
    var head = document.head || document.documentElement;
    [baseStyle, fixStyle, themeStyle].forEach(function (el) {
      if (el.parentNode !== head || head.lastElementChild !== themeStyle) head.appendChild(el);
    });
  }

  // The site's theme lives in --theme-* variables on <html style="...">.
  function applyTheme() {
    var st = document.documentElement.style, out = [];
    for (var i = 0; i < st.length; i++) {
      var p = st[i];
      if (p.indexOf('--theme-') !== 0) continue;
      var v = st.getPropertyValue(p);
      var nv = recolor(v);
      if (nv !== v) out.push(p + ':' + nv + '!important');
    }
    out.push('--theme-root-bg:' + BG + '!important', '--theme-background-main:' + BG + '!important',
      '--theme-type-logo:#ff3d2e!important', '--theme-brand-accent:#ff3d2e!important', '--theme-type-link:#ff5a4d!important', '--theme-type-linkHover:#ff8a7f!important');
    var css = ':root{' + out.join(';') + '}';
    if (themeStyle.textContent !== css) themeStyle.textContent = css;
  }

  // Colours written straight into the site's stylesheets (not through the theme variables).
  var scanned = typeof WeakSet === 'function' ? new WeakSet() : null;
  var fixes = [];

  function scanRules(rules, wrapOpen, wrapClose) {
    for (var i = 0; i < rules.length; i++) {
      var rule = rules[i];
      // Tailwind keeps its utilities in @layer blocks; unlayered overrides beat them, so no wrapper.
      if (rule.cssRules && rule.conditionText == null && !rule.selectorText) {
        scanRules(rule.cssRules, wrapOpen, wrapClose);
        continue;
      }
      if (rule.cssRules && rule.conditionText != null) {
        var at = rule.constructor && rule.constructor.name === 'CSSSupportsRule' ? '@supports ' : '@media ';
        scanRules(rule.cssRules, wrapOpen + at + rule.conditionText + '{', wrapClose + '}');
        continue;
      }
      if (!rule.style || !rule.selectorText) continue;
      var decls = [];
      for (var j = 0; j < rule.style.length; j++) {
        var prop = rule.style[j];
        var val = rule.style.getPropertyValue(prop);
        if (!/#|rgb/i.test(val)) continue;
        var nv = recolor(val);
        if (nv !== val) decls.push(prop + ':' + nv + '!important');
      }
      if (decls.length) fixes.push(wrapOpen + rule.selectorText + '{' + decls.join(';') + '}' + wrapClose);
    }
  }

  function scanSheets() {
    var sheets = document.styleSheets, before = fixes.length;
    for (var i = 0; i < sheets.length; i++) {
      var sh = sheets[i];
      var owner = sh.ownerNode;
      if (owner && owner.id && owner.id.indexOf('vx-') === 0) continue;
      if (scanned ? scanned.has(sh) : sh.__vx) continue;
      var rules;
      try { rules = sh.cssRules; } catch (e) { continue; } // other sites' stylesheets
      if (!rules) continue;
      if (scanned) scanned.add(sh); else sh.__vx = true;
      scanRules(rules, '', '');
    }
    if (fixes.length !== before) fixStyle.textContent = fixes.join('\n');
  }

  /* ---------- logo and name ---------- */

  function logoFor(src) {
    if (!src || src.indexOf('/brand/') < 0) return null;
    return /wordmark/i.test(src) ? WORD : LOGO;
  }

  function fixImg(img) {
    var src = img.getAttribute('src');
    var to = logoFor(src);
    if (to && src !== to) {
      img.setAttribute('src', to);
      img.removeAttribute('srcset');
      img.setAttribute('alt', NAME);
      img.classList.add('vx-logo');
    }
  }

  // Every mention of the site goes: its email addresses are removed, its name and domains become VxMovies.
  var EMAIL_RE = /[\w.+-]+@cinejoy\.[a-z]+/gi;
  var NAME_RE = /cinejoy(?:\.(?:pk|to|com|net|org|app|tv|cc))?/gi;
  var ATTRS = ['title', 'alt', 'aria-label', 'placeholder', 'content'];

  function rename(t) {
    return t.replace(EMAIL_RE, '').replace(NAME_RE, NAME);
  }

  function fixText(node) {
    var t = node.nodeValue;
    if (t && /cinejoy/i.test(t)) node.nodeValue = rename(t);
  }

  function fixAttrs(el) {
    if (el.tagName === 'A') {
      var href = el.getAttribute('href') || '';
      if (/^mailto:.*cinejoy/i.test(href) || /@cinejoy\./i.test(el.textContent)) {
        el.style.setProperty('display', 'none', 'important');
        return;
      }
    }
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (v && /cinejoy/i.test(v)) el.setAttribute(ATTRS[i], rename(v));
    }
  }

  function fixLoading(el) {
    if (el.__vx) return;
    el.__vx = true;
    var img = document.createElement('img');
    img.src = LOGO;
    img.alt = NAME;
    img.className = 'vx-loading';
    el.style.display = 'none';
    el.parentNode && el.parentNode.insertBefore(img, el);
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1 };

  function fixTree(root) {
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 || SKIP[root.tagName]) return;
    if (root.tagName === 'IMG') fixImg(root);
    fixAttrs(root);
    var els = root.getElementsByTagName('*');
    for (var e = 0; e < els.length; e++) fixAttrs(els[e]);
    if (root.classList && root.classList.contains('loading-logo')) fixLoading(root);
    var imgs = root.querySelectorAll ? root.querySelectorAll('img[src*="/brand/"]') : [];
    for (var i = 0; i < imgs.length; i++) fixImg(imgs[i]);
    var grounds = root.querySelectorAll ? root.querySelectorAll('svg.ground') : [];
    for (var gi = 0; gi < grounds.length; gi++) {
      var scene = grounds[gi].closest ? grounds[gi].closest('.scene') : null;
      (scene || grounds[gi].parentNode).classList.add('vx-hidden');
    }
    // The site's "Good news!" style announcements: close them (so the site marks them seen) unshown.
    var notices = root.querySelectorAll ? root.querySelectorAll('.notice-panel .notice-close') : [];
    for (var ni = 0; ni < notices.length; ni++) notices[ni].click();
    var loads = root.querySelectorAll ? root.querySelectorAll('.loading-logo') : [];
    for (var k = 0; k < loads.length; k++) fixLoading(loads[k]);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { return n.parentNode && SKIP[n.parentNode.tagName] ? 2 : 1; }
    });
    var n;
    while ((n = w.nextNode())) fixText(n);
  }

  function fixHead() {
    if (/cinejoy/i.test(document.title)) document.title = rename(document.title);
    var metas = document.querySelectorAll('meta[content*="inejoy"], meta[content*="INEJOY"]');
    for (var i = 0; i < metas.length; i++) fixAttrs(metas[i]);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m && m.getAttribute('content') !== BG) m.setAttribute('content', BG);
  }

  /* ---------- wiring ---------- */

  var pending = false;
  function soon() {
    if (pending) return;
    pending = true;
    (window.requestAnimationFrame || setTimeout)(function () {
      pending = false;
      scanSheets();
      keepLast();
      fixHead();
    });
  }

  /* ---------- "Continue watching" card when the app opens ---------- */

  // Once per app launch: if you were part-way through something, offer to jump straight back in.
  // Reads the site's own saved progress (Cinejoy::Progress in localStorage).
  function resumeCard() {
    if (window.top !== window || /^\/watch\//.test(location.pathname)) return;
    try { if (sessionStorage.getItem('vx_resume')) return; sessionStorage.setItem('vx_resume', '1'); } catch (e) { return; }
    var items;
    try { items = JSON.parse(localStorage.getItem('Cinejoy::Progress')).state.items; } catch (e) { return; }
    var best = null;
    Object.keys(items || {}).forEach(function (id) {
      var it = items[id], p, url, sub = '', when;
      if (!it) return;
      if (it.type === 'movie' && it.progress) {
        p = it.progress; when = it.updatedAt; url = '/watch/movie/' + id;
      } else if (it.episodes) {
        var ep = null;
        Object.keys(it.episodes).forEach(function (k) {
          var e = it.episodes[k];
          if (e && e.progress && (!ep || (e.updatedAt || 0) > (ep.updatedAt || 0))) ep = e;
        });
        var season = ep && it.seasons && it.seasons[ep.seasonId];
        if (!ep || !season) return;
        p = ep.progress; when = ep.updatedAt || it.updatedAt;
        url = '/watch/tv/' + id + '/' + season.number + '/' + ep.number;
        sub = 'S' + season.number + ' E' + ep.number + (ep.title ? ' · ' + ep.title : '');
      } else return;
      var left = p.duration - p.watched;
      if (!(p.duration > 0) || p.watched < 60 || left < 120 || left < p.duration * 0.03) return; // barely started or done
      if (Date.now() - (when || 0) > 21 * 864e5) return; // a few weeks old: not worth asking
      if (!best || when > best.when) best = { it: it, url: url, sub: sub, when: when, left: left, frac: p.watched / p.duration };
    });
    if (!best) return;

    var mins = Math.round(best.left / 60);
    var leftText = (mins >= 60 ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm' : mins + 'm') + ' left';
    var css = document.createElement('style');
    css.textContent =
      '.vx-resume{position:fixed;z-index:2147483000;left:32px;bottom:32px;width:min(470px,calc(100vw - 24px));display:flex;' +
      'gap:16px;padding:14px;border-radius:20px;background:rgba(18,18,24,.94);border:1px solid rgba(255,255,255,.08);' +
      'box-shadow:0 18px 50px rgba(0,0,0,.6);color:#fff;font-family:inherit;opacity:0;transform:translateY(16px);' +
      'transition:opacity .35s ease,transform .45s cubic-bezier(.2,.8,.3,1)}' +
      '.vx-resume.in{opacity:1;transform:none}' +
      '.vx-resume .pic{flex:none;width:150px;aspect-ratio:16/9;border-radius:12px;background:#222 center/cover no-repeat;position:relative;overflow:hidden}' +
      '.vx-resume .pic i{position:absolute;left:0;bottom:0;height:3px;background:#ff3d2e}' +
      '.vx-resume .txt{min-width:0;flex:1;display:flex;flex-direction:column;justify-content:center}' +
      '.vx-resume .k{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ff5a4a;font-weight:600}' +
      '.vx-resume .t{font-size:17px;font-weight:700;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.vx-resume .s{font-size:13px;color:rgba(255,255,255,.6);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.vx-resume .b{display:flex;gap:8px;margin-top:10px}' +
      '.vx-resume .b a,.vx-resume .b button{font:inherit;font-size:14px;font-weight:600;border-radius:999px;padding:8px 16px;' +
      'border:0;cursor:pointer;text-decoration:none;line-height:1.2}' +
      '.vx-resume .go{background:#fff;color:#0b0b0f}.vx-resume .no{background:rgba(255,255,255,.1);color:#fff}' +
      '@media (max-width:640px){.vx-resume{left:12px;bottom:96px}.vx-resume .pic{width:112px}}';
    document.head.appendChild(css);

    var box = document.createElement('div');
    box.className = 'vx-resume';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Continue watching');
    var pic = document.createElement('div');
    pic.className = 'pic';
    if (best.it.backdrop || best.it.poster) pic.style.backgroundImage = 'url("' + (best.it.backdrop || best.it.poster) + '")';
    var bar = document.createElement('i');
    bar.style.width = Math.round(best.frac * 100) + '%';
    pic.appendChild(bar);
    var txt = document.createElement('div');
    txt.className = 'txt';
    function line(cls, text) { var d = document.createElement('div'); d.className = cls; d.textContent = text; txt.appendChild(d); }
    line('k', 'Continue watching');
    line('t', best.it.title || '');
    line('s', (best.sub ? best.sub + '  ·  ' : '') + leftText);
    var row = document.createElement('div');
    row.className = 'b';
    var go = document.createElement('a');
    go.className = 'go';
    go.href = best.url; // a real link, so the site opens it instantly without reloading
    go.textContent = '▶  Resume';
    var no = document.createElement('button');
    no.className = 'no';
    no.type = 'button';
    no.textContent = 'Not now';
    row.appendChild(go);
    row.appendChild(no);
    txt.appendChild(row);
    box.appendChild(pic);
    box.appendChild(txt);
    document.body.appendChild(box);
    requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('in'); }); });

    var timer;
    function close() {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey, true);
      box.classList.remove('in');
      setTimeout(function () { box.remove(); css.remove(); }, 450);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    go.addEventListener('click', function () { setTimeout(close, 50); });
    no.addEventListener('click', close);
    document.addEventListener('keydown', onKey, true);
    timer = setTimeout(close, 20000);
  }

  function start() {
    keepLast();
    applyTheme();
    scanSheets();
    fixHead();
    if (document.body) fixTree(document.body);

    new MutationObserver(function (muts) {
      var restyle = false;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'attributes') {
          if (m.target.tagName === 'IMG') fixImg(m.target);
          fixAttrs(m.target);
          continue;
        }
        if (m.type === 'characterData') { fixText(m.target); continue; }
        for (var j = 0; j < m.addedNodes.length; j++) {
          var a = m.addedNodes[j];
          if (a.nodeType === 1 && (a.tagName === 'LINK' || a.tagName === 'STYLE')) {
            restyle = true;
            if (a.tagName === 'LINK') a.addEventListener('load', soon);
          } else {
            fixTree(a);
          }
        }
      }
      if (restyle) soon();
    }).observe(document.documentElement, {
      subtree: true, childList: true, characterData: true,
      // Not 'style': players and sliders rewrite inline styles many times a second, and watching
      // those everywhere would slow the page down for nothing.
      attributes: true, attributeFilter: ['src', 'href', 'title', 'alt', 'aria-label', 'placeholder']
    });
    // The theme colours live in <html style>: watch just that one element's style.
    new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });

    // Wait for the loading screen to clear before offering to resume.
    setTimeout(resumeCard, 2800);

    // Lazy route styles can finish loading without a DOM change we see; catch up a few times.
    var tries = 0, t = setInterval(function () { soon(); if (++tries > 10) clearInterval(t); }, 1500);
  }

  // Theme first, as early as possible, so the green never flashes.
  if (document.documentElement) {
    keepLast();
    applyTheme();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* The site's own watch party (player settings): its name box puts a random name back ("Couch662") the
 * moment it's emptied, so a name can't be deleted and retyped. The site never hears about the box
 * going empty: it stays clear on screen, and the site takes the new name from the first letter typed. */
(function () {
  'use strict';
  if (window.top !== window || !/(^|\.)cinejoy\.pk$/i.test(location.hostname)) return;
  window.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.tagName === 'INPUT' && /^wp-nick/.test(t.id || '') && t.value === '') e.stopImmediatePropagation();
  }, true);
})();

/* VxMovies watch party: watch the same film or episode together on different devices (Fire TV,
 * phones, PCs). Play, pause, skips and opening the next episode stay in sync for everyone.
 *
 * There is no VxMovies server: party messages go through a free public MQTT relay, on a topic named
 * after the 6-digit party code. Only the code, which page is open and the play/pause/time state are
 * sent, never names or logins. build_skin.py appends this file to skin.js, so both apps load it.
 *
 * Open the panel with window.__vxParty.open() (the TV menu, the PC right-click menu, or the party
 * button the player gets). */
(function () {
  'use strict';
  if (window.top !== window || window.__vxParty || !/(^|\.)cinejoy\.pk$/i.test(location.hostname)) return;

  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  var PREFIX = 'vxmovies/party/v1/';
  var me = Math.random().toString(36).slice(2, 10);
  var party = null; // { code, host }
  try { party = JSON.parse(sessionStorage.getItem('vx_party') || 'null'); } catch (e) {}

  /* ---------- a tiny MQTT 3.1.1 client over WebSocket (QoS 0 only) ---------- */

  var enc = new TextEncoder(), dec = new TextDecoder();
  var ws = null, live = false, broker = 0, backoff = 1000, pinger = null, buf = new Uint8Array(0), outbox = [];

  function str(s) { var b = enc.encode(s); return [b.length >> 8, b.length & 255].concat(Array.from(b)); }

  function packet(type, body) {
    var len = body.length, head = [type];
    do { var d = len % 128; len = Math.floor(len / 128); head.push(len > 0 ? d | 128 : d); } while (len > 0);
    return new Uint8Array(head.concat(body));
  }

  function topic() { return PREFIX + party.code; }

  function connect() {
    if (!party || ws) return;
    var sock;
    try { sock = new WebSocket(BROKERS[broker % BROKERS.length], 'mqtt'); } catch (e) { return retry(); }
    ws = sock;
    sock.binaryType = 'arraybuffer';
    sock.onopen = function () {
      // CONNECT: protocol "MQTT" level 4, clean session, 60 s keep-alive.
      sock.send(packet(0x10, [0, 4, 77, 81, 84, 84, 4, 2, 0, 60].concat(str('vx' + me + Math.random().toString(36).slice(2, 6)))));
    };
    sock.onmessage = function (e) {
      var b = new Uint8Array(e.data), n = new Uint8Array(buf.length + b.length);
      n.set(buf); n.set(b, buf.length); buf = n;
      read();
    };
    sock.onclose = sock.onerror = function () {
      if (ws !== sock) return;
      ws = null; live = false; buf = new Uint8Array(0);
      clearInterval(pinger);
      retry();
    };
  }

  function retry() {
    if (!party) return;
    broker++; // try the other relay next
    setTimeout(connect, backoff);
    backoff = Math.min(backoff * 2, 15000);
  }

  function read() {
    while (buf.length >= 2) {
      var len = 0, mul = 1, i = 1, byte;
      do {
        if (i >= buf.length) return;
        byte = buf[i++]; len += (byte & 127) * mul; mul *= 128;
      } while (byte & 128);
      if (buf.length < i + len) return;
      var type = buf[0] >> 4, flags = buf[0] & 15, body = buf.slice(i, i + len);
      buf = buf.slice(i + len);
      if (type === 2 && body[1] === 0) opened();
      else if (type === 3) {
        var tl = (body[0] << 8) | body[1], off = 2 + tl + (((flags >> 1) & 3) ? 2 : 0);
        try { got(JSON.parse(dec.decode(body.slice(off)))); } catch (e) {}
      }
    }
  }

  function opened() {
    live = true; backoff = 1000;
    ws.send(packet(0x82, [0, 1].concat(str(topic()), [0]))); // SUBSCRIBE, QoS 0
    clearInterval(pinger);
    pinger = setInterval(function () { if (ws && live) ws.send(new Uint8Array([0xc0, 0])); }, 30000);
    var q = outbox; outbox = [];
    q.forEach(send);
    send({ t: 'hello' });
  }

  function send(m) {
    if (!party) return;
    m.from = me;
    var data = packet(0x30, str(topic()).concat(Array.from(enc.encode(JSON.stringify(m)))));
    if (ws && live) ws.send(data); else if (m.t !== 'tick' && m.t !== 'here') outbox.push(m);
  }

  /* ---------- keeping the players together ---------- */

  var quietUntil = 0;     // our own changes to the video, which shouldn't be sent back out
  var pending = null;     // a state to apply once the next page's video is ready
  var members = {};       // other people, by id: when we last heard from them
  var lastPath = location.pathname;
  var seekTimer = null;
  var pageAt = 0;         // when the page last changed: the site's own autoplay isn't anyone's choice
  var settleTimer = null;

  function video() {
    var vs = document.querySelectorAll('video'), best = null, area = 0;
    for (var i = 0; i < vs.length; i++) {
      var r = vs[i].getBoundingClientRect();
      if (r.width * r.height > area) { area = r.width * r.height; best = vs[i]; }
    }
    return best;
  }

  function watching() { return /^\/watch\//.test(location.pathname); }

  function stateOf(v) { return { url: location.pathname, time: v ? v.currentTime : 0, playing: v ? !v.paused : false }; }

  function quiet(ms) { quietUntil = Math.max(quietUntil, Date.now() + (ms || 2500)); }

  function clock(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }

  // Someone else's play, pause or skip, applied here.
  function apply(m) {
    var v = video();
    if (!v || v.readyState < 1) { pending = m; return; }
    pending = null;
    quiet();
    if (typeof m.time === 'number') {
      var target = m.time + (m.playing ? 0.4 : 0);
      if (Math.abs(v.currentTime - target) > 1.5) v.currentTime = target;
    }
    if (m.playing && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    else if (m.playing === false && !v.paused) v.pause();
  }

  // Opens the page the party is on, the way the site's own links do (no reload).
  function go(url, then) {
    pending = then || null;
    lastPath = url; // arriving here because of the party: don't announce it back
    pageAt = Date.now();
    var a = document.createElement('a');
    a.href = url;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function got(m) {
    if (!m || m.from === me || !party) return;
    var fresh = !members[m.from];
    members[m.from] = Date.now();
    if (m.t === 'bye') { delete members[m.from]; toast('Someone left the party'); return badge(); }
    if (m.t === 'hello') {
      if (fresh) toast('Someone joined the party');
      // Whoever started the party tells newcomers what's on.
      if (party.host) {
        var v = watching() ? video() : null;
        send(v ? (function (s) { s.t = 'state'; return s; })(stateOf(v)) : { t: 'state' });
      } else send({ t: 'here' });
      return badge();
    }
    if (fresh) badge();
    if (m.t === 'here') return;
    if (!m.url) return; // the host isn't watching anything yet
    if (m.url !== location.pathname) {
      // Ticks don't pull anyone along (you can browse while the party watches); everything else does.
      if (m.t === 'tick') return;
      if (m.t === 'open') toast('The party is opening something new');
      go(m.url, m.t === 'open' ? null : m);
      return;
    }
    if (m.t === 'tick') {
      // Every few seconds from the host: nudge anyone who has drifted.
      var v2 = video();
      if (!v2 || v2.readyState < 1 || Date.now() < quietUntil) return;
      var drift = Math.abs(v2.currentTime - (m.time + (m.playing ? 0.3 : 0)));
      if (drift > 2.5 || m.playing === v2.paused) apply(m);
      return;
    }
    if (m.t === 'play') toast('Party: playing');
    else if (m.t === 'pause') toast('Party: paused at ' + clock(m.time));
    else if (m.t === 'seek') toast('Party: skipped to ' + clock(m.time));
    if (m.t !== 'open') apply(m);
  }

  // Our own play, pause and skips, sent to everyone.
  ['play', 'pause', 'seeked'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (!party || !e.target || e.target.tagName !== 'VIDEO' || e.target !== video() || Date.now() < quietUntil) return;
      if (Date.now() - pageAt < 5000) return; // the player starting up by itself
      var s = stateOf(e.target);
      if (type === 'seeked') {
        // Holding a skip key fires many: send where it ends up.
        clearTimeout(seekTimer);
        seekTimer = setTimeout(function () { var x = stateOf(video()); x.t = 'seek'; send(x); }, 350);
        return;
      }
      s.t = type;
      send(s);
    }, true);
  });

  setInterval(function () {
    if (!party) return;
    // Opening a film or episode (including the player's own Next Episode) takes the party along.
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      pageAt = Date.now();
      if (watching()) {
        send({ t: 'open', url: lastPath });
        // Once the player has settled, tell everyone exactly where it is.
        clearTimeout(settleTimer);
        var here = lastPath;
        settleTimer = setTimeout(function () {
          var v = video();
          if (party && v && location.pathname === here) { var s = stateOf(v); s.t = 'state'; send(s); }
        }, 5500);
      }
    }
    if (pending) apply(pending);
    partyButton();
  }, 600);

  setInterval(function () {
    if (!party) return;
    if (party.host) {
      var v = watching() ? video() : null;
      if (v) { var s = stateOf(v); s.t = 'tick'; send(s); } else send({ t: 'here' });
    } else send({ t: 'here' });
    // Forget anyone not heard from in a while.
    var now = Date.now(), changed = false;
    Object.keys(members).forEach(function (k) { if (now - members[k] > 45000) { delete members[k]; changed = true; } });
    if (changed) badge();
  }, 4000);

  /* ---------- starting, joining and leaving ---------- */

  function save() { try { if (party) sessionStorage.setItem('vx_party', JSON.stringify(party)); else sessionStorage.removeItem('vx_party'); } catch (e) {} }

  function start() {
    var n = new Uint32Array(1);
    crypto.getRandomValues(n);
    party = { code: String(100000 + n[0] % 900000), host: true };
    members = {};
    save(); connect(); badge(true);
    toast('Party started: code ' + pretty(party.code));
  }

  function join(code) {
    code = String(code || '').replace(/\D/g, '');
    if (code.length !== 6) return false;
    party = { code: code, host: false };
    members = {};
    save(); connect(); badge(true);
    toast('Joined party ' + pretty(code) + '. Waiting for the others...');
    return true;
  }

  function leave() {
    if (!party) return;
    try { if (ws && live) send({ t: 'bye' }); } catch (e) {}
    var sock = ws;
    party = null; ws = null; live = false; members = {}; pending = null; outbox = [];
    clearInterval(pinger);
    save();
    setTimeout(function () { try { sock && sock.close(); } catch (e) {} }, 300);
    badge();
    toast('You left the party');
  }

  function pretty(code) { return code.slice(0, 3) + ' ' + code.slice(3); }

  /* ---------- looks ---------- */

  var css = document.createElement('style');
  css.textContent =
    '.vxp-back{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center}' +
    '.vxp{width:min(440px,calc(100vw - 28px));padding:24px;border-radius:22px;background:#141419;border:1px solid rgba(255,255,255,.08);' +
    'box-shadow:0 24px 70px rgba(0,0,0,.6);color:#fff;font-family:inherit;text-align:left}' +
    '.vxp h2{margin:0;font-size:22px;font-weight:800;display:flex;align-items:center;gap:10px}' +
    '.vxp h2 svg{color:#ff3d2e;flex:none}' +
    '.vxp p{margin:8px 0 0;font-size:14px;line-height:1.45;color:rgba(255,255,255,.65)}' +
    '.vxp .code{margin:16px 0 4px;font-size:44px;font-weight:800;letter-spacing:.08em;color:#fff;font-variant-numeric:tabular-nums}' +
    '.vxp .who{font-size:13px;color:#ff6b5e;font-weight:600}' +
    '.vxp .row{display:flex;gap:10px;margin-top:18px;align-items:center}' +
    '.vxp button,.vxp input{font:inherit;font-size:15px;font-weight:600;border-radius:999px;padding:11px 20px;border:0;line-height:1.2}' +
    '.vxp button{cursor:pointer;background:rgba(255,255,255,.1);color:#fff}' +
    '.vxp button.main{background:#ff3d2e;color:#fff}' +
    '.vxp input{flex:1;min-width:0;background:rgba(255,255,255,.08);color:#fff;letter-spacing:.12em;text-align:center;outline:none}' +
    '.vxp input:focus{box-shadow:0 0 0 2px #ff3d2e}' +
    '.vxp .or{margin:18px 0 0;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.4)}' +
    '.vxp .err{color:#ff6b5e;font-size:13px;min-height:18px;margin-top:6px}' +
    '.vxp-badge{position:fixed;z-index:2147483050;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;' +
    'padding:6px 14px 6px 10px;border-radius:999px;background:rgba(18,18,24,.88);border:1px solid rgba(255,255,255,.1);color:#fff;' +
    'font:600 13px/1.2 system-ui,sans-serif;cursor:pointer;transition:opacity .3s}' +
    '.vxp-badge i{width:8px;height:8px;border-radius:50%;background:#ff3d2e;box-shadow:0 0 0 3px rgba(255,61,46,.25)}' +
    '.vxp-badge.small{opacity:.55}' +
    '.vxp-toast{position:fixed;z-index:2147483060;top:52px;left:50%;transform:translateX(-50%);padding:9px 16px;border-radius:12px;' +
    'background:rgba(18,18,24,.94);color:#fff;font:500 14px/1.3 system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .25s}' +
    '.vxp-toast.in{opacity:1}';

  var ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>' +
    '<path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function ensureCss() { if (!css.isConnected) (document.head || document.documentElement).appendChild(css); }

  var toastEl = null, toastTimer = null;
  function toast(text) {
    if (!document.body) return;
    ensureCss();
    if (!toastEl) { toastEl = el('div', 'vxp-toast'); document.body.appendChild(toastEl); }
    toastEl.textContent = text;
    toastEl.classList.add('in');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('in'); }, 2800);
  }

  var badgeEl = null, badgeTimer = null;
  function badge(loud) {
    if (!document.body) return;
    if (!party) { if (badgeEl) { badgeEl.remove(); badgeEl = null; } return; }
    ensureCss();
    if (!badgeEl) {
      badgeEl = el('div', 'vxp-badge');
      badgeEl.addEventListener('click', open);
      document.body.appendChild(badgeEl);
    }
    var n = Object.keys(members).length + 1;
    badgeEl.textContent = '';
    badgeEl.appendChild(el('i'));
    badgeEl.appendChild(document.createTextNode('Party ' + pretty(party.code) + '  ·  ' + n + ' watching'));
    // Fades back after a few seconds, so it doesn't sit over the film.
    badgeEl.classList.remove('small');
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(function () { badgeEl && badgeEl.classList.add('small'); }, loud ? 8000 : 5000);
  }

  var panel = null;
  function close() {
    if (!panel) return;
    panel.remove(); panel = null;
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }

  function open() {
    close();
    ensureCss();
    panel = el('div', 'vxp-back');
    var box = el('div', 'vxp');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Watch party');
    panel.appendChild(box);
    panel.addEventListener('click', function (e) { if (e.target === panel) close(); });
    var h = el('h2');
    h.innerHTML = ICON;
    h.appendChild(document.createTextNode('Watch party'));
    box.appendChild(h);

    if (party) {
      box.appendChild(el('div', 'code', pretty(party.code)));
      var n = Object.keys(members).length + 1;
      box.appendChild(el('div', 'who', n === 1 ? 'Just you so far' : n + ' watching'));
      box.appendChild(el('p', null, 'Friends open Watch party in VxMovies and enter this code. ' +
        'Play, pause, skips and the next episode stay in sync for everyone.'));
      var row = el('div', 'row');
      var done = el('button', 'main', 'Done');
      var bye = el('button', null, 'Leave party');
      done.type = bye.type = 'button';
      done.addEventListener('click', close);
      bye.addEventListener('click', function () { leave(); close(); });
      row.appendChild(done); row.appendChild(bye);
      box.appendChild(row);
    } else {
      box.appendChild(el('p', null, 'Watch together on different devices: Firestick, phone or PC. ' +
        'Play, pause, skips and the next episode stay in sync for everyone.'));
      var row1 = el('div', 'row');
      var go1 = el('button', 'main', 'Start a party');
      go1.type = 'button';
      go1.addEventListener('click', function () { start(); open(); });
      row1.appendChild(go1);
      box.appendChild(row1);
      box.appendChild(el('div', 'or', 'Or join one'));
      var row2 = el('div', 'row');
      var input = el('input');
      input.type = 'text';
      input.inputMode = 'numeric';
      input.maxLength = 7;
      input.placeholder = '6-digit code';
      input.setAttribute('aria-label', 'Party code');
      var go2 = el('button', null, 'Join');
      go2.type = 'button';
      var err = el('div', 'err');
      function tryJoin() {
        if (join(input.value)) close();
        else err.textContent = 'Enter the 6-digit code from the person who started the party.';
      }
      go2.addEventListener('click', tryJoin);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tryJoin(); } });
      row2.appendChild(input); row2.appendChild(go2);
      box.appendChild(row2);
      box.appendChild(err);
    }
    document.body.appendChild(panel);
    document.addEventListener('keydown', onKey, true);
  }

  // A party button in the player's top bar, next to Cast.
  function partyButton() {
    if (!watching() || document.querySelector('.vxp-btn')) return;
    var cast = document.querySelector('button[aria-label="Cast to Device"]');
    if (!cast || !cast.parentElement) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cast.className + ' vxp-btn';
    b.setAttribute('aria-label', 'Watch party');
    b.title = 'Watch party';
    b.innerHTML = ICON;
    b.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    cast.parentElement.insertBefore(b, cast);
  }
  setInterval(function () { if (!party) partyButton(); }, 1500);

  window.__vxParty = { open: open, leave: leave, start: start, join: join };

  // Still in a party after a page reload: carry on.
  if (party) {
    var resume = function () { connect(); badge(true); };
    if (document.body) resume(); else document.addEventListener('DOMContentLoaded', resume);
  }
})();
