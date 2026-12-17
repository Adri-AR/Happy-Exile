; Instalador de Happy Exile. Se compila desde tools/publicar.sh
Unicode true
Target amd64-unicode
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
!define APP "Happy Exile"
!define CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\HappyExile"
Name "${APP}"
OutFile "${SALIDA}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Happy Exile"
InstallDirRegKey HKCU "Software\HappyExile" "Carpeta"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "Instalador de ${APP}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" ""
!define MUI_ICON "${ICONO}"
!define MUI_UNICON "${ICONO}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\Happy Exile.exe"
!define MUI_COMPONENTSPAGE_NODESC
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "English"
LangString ABIERTO ${LANG_SPANISH} "Happy Exile está abierto. Ciérralo, espera unos segundos y pulsa Reintentar."
LangString ABIERTO ${LANG_ENGLISH} "Happy Exile is open. Close it, wait a few seconds and press Retry."
LangString PROGRAMA ${LANG_SPANISH} "Programa"
LangString PROGRAMA ${LANG_ENGLISH} "Program"
LangString ESCRITORIO ${LANG_SPANISH} "Acceso directo en el escritorio"
LangString ESCRITORIO ${LANG_ENGLISH} "Desktop shortcut"
LangString DATOS ${LANG_SPANISH} "¿Quieres borrar también tus builds, objetos guardados y ajustes?$\r$\n$\r$\nSi dices que no, se quedan en la carpeta:$\r$\n$INSTDIR\datos"
LangString DATOS ${LANG_ENGLISH} "Do you also want to delete your builds, saved items and settings?$\r$\n$\r$\nIf you say no, they stay in this folder:$\r$\n$INSTDIR\datos"

!macro CERRADO un
Function ${un}cerrado
  otra:
  ${If} ${FileExists} "$INSTDIR\Happy Exile.exe"
    ClearErrors
    FileOpen $0 "$INSTDIR\Happy Exile.exe" a
    ${If} ${Errors}
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(ABIERTO)" /SD IDCANCEL IDRETRY otra
      Abort
    ${EndIf}
    FileClose $0
  ${EndIf}
FunctionEnd
!macroend
!insertmacro CERRADO ""
!insertmacro CERRADO "un."

Section "$(PROGRAMA)"
  SectionIn RO
  Call cerrado
  SetOutPath "$INSTDIR"
  ; solo archivos del programa: la carpeta «datos» no se toca
  File "${ORIGEN}\Happy Exile.exe"
  File "${ORIGEN}\LEEME.txt"
  SetOutPath "$INSTDIR\pesos"
  File "${ORIGEN}\pesos\*.*"
  SetOutPath "$INSTDIR\licencias"
  File "${ORIGEN}\licencias\*.*"
  SetOutPath "$INSTDIR"
  CreateShortCut "$SMPROGRAMS\Happy Exile.lnk" "$INSTDIR\Happy Exile.exe"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  WriteRegStr HKCU "Software\HappyExile" "Carpeta" "$INSTDIR"
  WriteRegStr HKCU "${CLAVE}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${CLAVE}" "DisplayIcon" "$INSTDIR\Happy Exile.exe"
  WriteRegStr HKCU "${CLAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegStr HKCU "${CLAVE}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKCU "${CLAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLAVE}" "NoRepair" 1
SectionEnd
Section "$(ESCRITORIO)"
  CreateShortCut "$DESKTOP\Happy Exile.lnk" "$INSTDIR\Happy Exile.exe"
SectionEnd

Section "Uninstall"
  Call un.cerrado
  Delete "$SMPROGRAMS\Happy Exile.lnk"
  Delete "$DESKTOP\Happy Exile.lnk"
  Delete "$INSTDIR\Happy Exile.exe"
  Delete "$INSTDIR\Happy Exile.exe.anterior"
  Delete "$INSTDIR\LEEME.txt"
  Delete "$INSTDIR\Desinstalar.exe"
  Delete "$INSTDIR\pesos\pesos.json"
  Delete "$INSTDIR\pesos\LICENCIA.txt"
  RMDir "$INSTDIR\pesos"
  Delete "$INSTDIR\licencias\*.txt"
  Delete "$INSTDIR\licencias\*.md"
  RMDir "$INSTDIR\licencias"
  ; el motor y la ventana se vuelven a crear solos: no son datos del usuario
  RMDir /r "$INSTDIR\datos\motor"
  RMDir /r "$INSTDIR\datos\cache"
  RMDir /r "$INSTDIR\datos\ventana"
  ${If} ${FileExists} "$INSTDIR\datos\*.*"
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(DATOS)" /SD IDNO IDNO conserva
    RMDir /r "$INSTDIR\datos"
    conserva:
  ${EndIf}
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${CLAVE}"
  DeleteRegKey HKCU "Software\HappyExile"
SectionEnd
