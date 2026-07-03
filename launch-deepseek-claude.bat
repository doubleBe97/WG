@echo off
title Claude Code - DeepSeek Mode
echo.
echo ========================================
echo   Claude Code - DeepSeek Proxy
echo   (cheap tasks mode)
echo ========================================
echo.

set ANTHROPIC_AUTH_TOKEN=freecc
set ANTHROPIC_BASE_URL=http://localhost:8082
set CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1

echo ANTHROPIC_BASE_URL = %ANTHROPIC_BASE_URL%
echo Model discovery enabled
echo.
echo Make sure start-proxy.bat is running first!
echo.
echo Launching Claude Code...
echo.

claude
pause
