# Servidor local de "Entre Gloria y Glo"
#   powershell -ExecutionPolicy Bypass -File serve.ps1
# Para "Crear mi foto del look" (Gemini), define antes tu clave en la misma ventana:
#   $env:GEMINI_API_KEY = "tu-clave"
# La clave solo vive en este servidor local: la app nunca la ve.
param([int]$Port = 5173)
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$model = if ($env:GEMINI_IMAGE_MODEL) { $env:GEMINI_IMAGE_MODEL } else { 'gemini-nano-banana-2.1' }
$textModel = if ($env:GEMINI_TEXT_MODEL) { $env:GEMINI_TEXT_MODEL } else { 'gemini-3.8-flash' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Entre Gloria y Glo -> http://localhost:$Port/"
if ($env:GEMINI_API_KEY) { Write-Host "Gemini activo (modelo $model)" } else { Write-Host "Gemini sin configurar: falta `$env:GEMINI_API_KEY" }
$mime = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript'; '.css'='text/css'; '.png'='image/png'; '.jpg'='image/jpeg'; '.svg'='image/svg+xml'; '.json'='application/json' }

function Send-Json($ctx, [int]$status, [string]$json) {
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $ctx.Response.StatusCode = $status
  $ctx.Response.ContentType = 'application/json; charset=utf-8'
  $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
}

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))

    if ($path -eq 'api/gemini' -and $ctx.Request.HttpMethod -eq 'POST') {
      # Reenvía la petición a Gemini añadiendo la clave del servidor
      if ($env:APP_ACCESS_CODE -and $ctx.Request.Headers['x-app-code'] -ne $env:APP_ACCESS_CODE) {
        Send-Json $ctx 401 '{"error":{"code":"bad_code","message":"Código de acceso incorrecto"}}'
      } elseif (-not $env:GEMINI_API_KEY) {
        Send-Json $ctx 500 '{"error":{"code":"no_key","message":"Falta GEMINI_API_KEY en el servidor"}}'
      } else {
        $ms = New-Object IO.MemoryStream
        $ctx.Request.InputStream.CopyTo($ms)
        $body = $ms.ToArray()
        # ?kind=text -> modelo de texto (tallas); por defecto, modelo de imagen
        if ($ctx.Request.QueryString['kind'] -eq 'text') { $target = "v1beta/models/${textModel}" } else { $target = "v1/models/${model}" }
        $req = [Net.HttpWebRequest]::Create("https://generativelanguage.googleapis.com/${target}:generateContent")
        $req.Method = 'POST'
        $req.ContentType = 'application/json'
        $req.Headers.Add('x-goog-api-key', $env:GEMINI_API_KEY)
        $req.Timeout = 120000
        $req.ContentLength = $body.Length
        $s = $req.GetRequestStream(); $s.Write($body, 0, $body.Length); $s.Close()
        try { $resp = $req.GetResponse() } catch [Net.WebException] { $resp = $_.Exception.Response }
        if ($null -eq $resp) {
          Send-Json $ctx 502 '{"error":{"code":"network","message":"No se pudo conectar con Gemini"}}'
        } else {
          $ctx.Response.StatusCode = [int]$resp.StatusCode
          $ctx.Response.ContentType = 'application/json; charset=utf-8'
          $resp.GetResponseStream().CopyTo($ctx.Response.OutputStream)
          $resp.Close()
        }
      }
    }
    else {
      if ($path -eq '') { $path = 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $path))
      if ($file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $ext = [IO.Path]::GetExtension($file)
        $ctx.Response.Headers.Add('Cache-Control', 'no-store')
        if ($mime.ContainsKey($ext)) { $ctx.Response.ContentType = $mime[$ext] } else { $ctx.Response.ContentType = 'application/octet-stream' }
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else { $ctx.Response.StatusCode = 404 }
    }
  } catch {
    try { Send-Json $ctx 500 ('{"error":{"code":"server","message":' + (ConvertTo-Json ([string]$_.Exception.Message)) + '}}') } catch {}
  } finally {
    $ctx.Response.Close()
  }
}
