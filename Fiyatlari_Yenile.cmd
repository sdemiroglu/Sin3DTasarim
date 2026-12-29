@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
echo Tai_Soft 3D Baski Hesaplayici v1.4.0
echo 1 kg filament fiyatlari icin satici sayfalari kontrol edilecek.
set "PY=py -3"
%PY% -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 goto refresh
set "PY=python"
%PY% -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 goto refresh
echo Otomatik yenileme icin Python 3.10 veya daha yeni bir surum gerekiyor.
echo Hesaplayiciyi indirdiginiz HTML dosyasindan da kullanabilirsiniz.
goto failed
:refresh
%PY% -X utf8 scripts\prices.py
if errorlevel 1 goto failed
%PY% -X utf8 scripts\build.py
if errorlevel 1 goto failed
echo Guncel HTML ve ZIP bir ust dizindeki TaiSoft_3D_v140_release klasorune yazildi.
echo Eski HTML dosyanizda Fiyatlar menusunden fiyatlar.json dosyasini da ice aktarabilirsiniz.
start "" "..\TaiSoft_3D_v140_release\TaiSoft_3D_Hesaplayici_v1.4.0.html"
popd
endlocal
exit /b 0
:failed
echo Islem tamamlanamadi. Yukaridaki mesaji kontrol edin.
popd
pause
endlocal
exit /b 1
