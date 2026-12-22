Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!define APP "Rosavio Beta"
!define ROOT "$LOCALAPPDATA\Programs\Rosavio Beta"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\RosavioBeta"
Name "${APP}"
OutFile "D:\rv\beta-out\Rosavio-Beta-Setup.exe"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "${ROSE}"
!define MUI_UNICON "${ROSE}"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"

Function .onInit
  StrCpy $INSTDIR "${ROOT}"
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Rosavio Beta braucht Windows mit 64 Bit." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section "Rosavio Beta"
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  IfFileExists "$INSTDIR\*.*" occupied
  SetOutPath "$INSTDIR"
  ClearErrors
  File /r "${PACKAGE}\*.*"
  IfErrors failed
  WriteUninstaller "$INSTDIR\RemoveBeta.exe"
  CreateShortcut "$SMPROGRAMS\Rosavio Beta.lnk" "$INSTDIR\rosaviobeta.exe"
  CreateShortcut "$DESKTOP\Rosavio Beta.lnk" "$INSTDIR\rosaviobeta.exe"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\rosaviobeta.exe"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\RemoveBeta.exe"'
  IfErrors failed
  Goto done
occupied:
  MessageBox MB_ICONSTOP|MB_OK "Der Beta-Ordner ist schon vorhanden. Aktualisiere die Beta im Browser oder deinstalliere zuerst die vorhandene Beta." /SD IDOK
failed:
  SetErrorLevel 1
  Abort
done:
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  StrCmp $INSTDIR "${ROOT}" 0 unsafe
  IfFileExists "$INSTDIR\rosavio.exe" unsafe
  ReadINIStr $0 "$INSTDIR\application.ini" "App" "Name"
  StrCmp $0 "RosavioBeta" 0 unsafe
  Delete "$SMPROGRAMS\Rosavio Beta.lnk"
  Delete "$DESKTOP\Rosavio Beta.lnk"
  DeleteRegKey HKCU "${UNKEY}"
  ; Only delete known application files. Profiles are outside this directory.
  !include "D:\rv\beta-files.nsh"
  Delete "$INSTDIR\RemoveBeta.exe"
  RMDir "$INSTDIR"
  Goto done
unsafe:
  SetErrorLevel 1
  Abort
done:
SectionEnd
