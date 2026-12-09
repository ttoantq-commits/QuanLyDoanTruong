@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Thi dua Doan truong - chay thu

where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] Chua cai Node.js. Tai ban LTS tai https://nodejs.org roi chay lai tep nay.
  pause
  exit /b 1
)

if exist .env goto co_env
echo.
echo Lan dau chay: can mat khau cua tai khoan "postgres" (da dat khi cai PostgreSQL).
echo (Mat khau nen chi gom chu va so.)
set /p PGPASS=Nhap mat khau postgres: 
set APPPASS=app%RANDOM%%RANDOM%%RANDOM%
> .env echo DATABASE_ADMIN_URL=postgres://postgres:%PGPASS%@localhost:5432/qldt
>> .env echo QLDT_APP_PASSWORD=%APPPASS%
>> .env echo DATABASE_URL=postgres://qldt_app:%APPPASS%@localhost:5432/qldt
>> .env echo COOKIE_SECURE=false
echo Da tao tep .env
:co_env

echo.
echo [1/4] Cai thu vien (lan dau mat vai phut)...
call npm install --no-audit --no-fund
if errorlevel 1 goto loi

echo [2/4] Tao / cap nhat co so du lieu...
call npm run db:migrate
if errorlevel 1 goto loi

echo [3/4] Tao du lieu mau (bo qua neu da co)...
call npm run du-lieu-mau
if errorlevel 1 goto loi

echo [4/4] Dong goi ung dung...
call npm run build
if errorlevel 1 goto loi

echo.
echo =====================================================================
echo  Ung dung dang chay. Mo trinh duyet:  http://localhost:3000
echo  Dien thoai cung Wi-Fi: http://[dia-chi-IP-may-nay]:3000
echo  Dong cua so nay de tat ung dung.
echo =====================================================================
call npm start -- -H 0.0.0.0 -p 3000
goto :eof

:loi
echo.
echo [LOI] Co buoc bi loi o tren. Hay chup man hinh cua so nay gui lai.
pause
exit /b 1
