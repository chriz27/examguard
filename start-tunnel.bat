@echo off
setlocal enabledelayedexpansion
title ExamGuard - Cloud Tunnel Launcher (Ngrok & Cloudflare)
color 0b

:MENU
cls
echo ================================================================
echo          EXAMGUARD - CLOUD TUNNEL LAUNCHER v1.4
echo          Akses Online HTTPS Aman untuk Siswa & Proktor
echo ================================================================
echo.
echo   [1] Jalankan Ngrok Tunnel (Port 5173)
echo   [2] Jalankan Cloudflare Quick Tunnel (Gratis, Tanpa Akun)
echo   [3] Jalankan Cloudflare Named Tunnel (Token Zero Trust)
echo   [4] Buka Dashboard Pengaturan Mode Online di Browser
echo   [5] Keluar
echo.
echo ================================================================
set /p choice="Pilih opsi [1-5]: "

if "%choice%"=="1" goto NGROK
if "%choice%"=="2" goto CF_QUICK
if "%choice%"=="3" goto CF_NAMED
if "%choice%"=="4" goto OPEN_BROWSER
if "%choice%"=="5" goto EXIT
echo.
echo Pilihan tidak valid. Silakan coba lagi.
timeout /t 2 >nul
goto MENU

:NGROK
cls
echo ================================================================
echo                     MEMULAI NGROK TUNNEL
echo ================================================================
echo.
where ngrok >nul 2>nul
if %errorlevel% neq 0 (
    echo [PERINGATAN] Executable 'ngrok' tidak ditemukan di PATH sistem.
    echo Pastikan Anda telah mengunduh ngrok dari https://ngrok.com/download
    echo dan meletakkannya di folder sistem atau satu folder dengan skrip ini.
    echo.
    pause
    goto MENU
)
echo Apakah Anda ingin menggunakan Static Domain Ngrok?
set /p domain="Ketik domain (atau tekan ENTER untuk domain acak gratis): "
if not "%domain%"=="" (
    echo Menjalankan: ngrok http --url=%domain% 5173
    ngrok http --url=%domain% 5173
) else (
    echo Menjalankan: ngrok http 5173
    ngrok http 5173
)
goto MENU

:CF_QUICK
cls
echo ================================================================
echo              MEMULAI CLOUDFLARE QUICK TUNNEL
echo ================================================================
echo.
where cloudflared >nul 2>nul
if %errorlevel% neq 0 (
    echo [PERINGATAN] Executable 'cloudflared' tidak ditemukan di PATH sistem.
    echo Silakan unduh 'cloudflared-windows-amd64.exe' dari:
    echo https://github.com/cloudflare/cloudflared/releases/latest
    echo Lalu ubah namanya menjadi 'cloudflared.exe' dan letakkan di folder ini.
    echo.
    pause
    goto MENU
)
echo Menjalankan Cloudflare Quick Tunnel mengarah ke http://localhost:5173 ...
echo CATATAN: Salin tautan 'https://*.trycloudflare.com' yang muncul ke Pengaturan ExamGuard.
echo.
cloudflared tunnel --url http://localhost:5173
pause
goto MENU

:CF_NAMED
cls
echo ================================================================
echo              MEMULAI CLOUDFLARE NAMED TUNNEL
echo ================================================================
echo.
where cloudflared >nul 2>nul
if %errorlevel% neq 0 (
    echo [PERINGATAN] Executable 'cloudflared' tidak ditemukan di PATH sistem.
    echo Silakan unduh dari https://github.com/cloudflare/cloudflared/releases/latest
    echo.
    pause
    goto MENU
)
set /p token="Masukkan Tunnel Token dari Cloudflare Zero Trust: "
if "%token%"=="" (
    echo Token tidak boleh kosong.
    pause
    goto MENU
)
echo Menjalankan Cloudflare Tunnel dengan Token ...
cloudflared tunnel run --token %token%
pause
goto MENU

:OPEN_BROWSER
cls
echo Membuka halaman login / admin ExamGuard di browser...
start http://localhost:5173
goto MENU

:EXIT
cls
echo Terima kasih telah menggunakan ExamGuard.
exit /b 0
