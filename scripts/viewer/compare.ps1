# Index by the authored ID, never by the display label or PNG filename.
function Read-SceneCaptureSet($Directory) {
    try {
        Assert-PlainItem $Directory
        $doc = Read-JsonFile (Join-Path $Directory 'Capture.json')
        if ($doc -isnot [Collections.IDictionary] -or $doc.schema_version -isnot [long] -or $doc.schema_version -ne 1 -or
            $doc.captures -isnot [array] -or !$doc.captures.Count -or $doc.floor -isnot [bool]) {
            throw 'Expected a version 1 capture manifest.'
        }
        foreach ($field in 'scene','renderer','mode','lighting','background') {
            Assert-SceneString $doc[$field] $field
        }
        foreach ($field in 'scene_sha256','viewer_sha256') {
            if ($doc[$field] -isnot [string] -or $doc[$field] -notmatch '\A[a-f0-9]{64}\z') { throw "Invalid $field." }
        }
        $size = $doc.resolution
        if ($size -isnot [array] -or $size.Count -ne 2 -or $size[0] -isnot [long] -or $size[1] -isnot [long] -or
            $size[0] -lt 1 -or $size[1] -lt 1 -or $size[0] -gt 8192 -or $size[1] -gt 8192 -or
            $size[0] * $size[1] -gt 16777216) { throw 'Invalid capture resolution.' }
        $index = [Collections.Specialized.OrderedDictionary]::new([StringComparer]::Ordinal)
        $files = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
        foreach ($shot in $doc.captures) {
            if ($shot -isnot [Collections.IDictionary]) { throw 'Expected a camera record.' }
            $id = $shot.camera
            Assert-SceneString $id 'camera'
            if ($shot.Contains('name')) { Assert-SceneString $shot.name "$id name" }
            if ($index.Contains($id)) { throw "Duplicate camera '$id'." }
            $index[$id] = $shot
            Assert-SceneString $shot.file 'file'
            if ($shot.file.IndexOfAny([IO.Path]::GetInvalidFileNameChars()) -ge 0 -or
                $shot.file -notmatch '\A.+\.png\z' -or $shot.file -match '^(con|prn|aux|nul|com\d|lpt\d) *\.' -or
                !$files.Add($shot.file)) { throw "Invalid PNG filename for '$id'." }
            if ($shot.sha256 -isnot [string] -or $shot.sha256 -notmatch '\A[a-f0-9]{64}\z') {
                throw "Invalid PNG digest for '$id'."
            }
            foreach ($field in 'position','target') { Assert-ScenePoint $shot[$field] "$id $field" }
            foreach ($field in 'yaw_deg','pitch_deg','distance') { Assert-SceneNumber $shot[$field] "$id $field" }
            Assert-SceneLens $shot $id
            if ($shot.projection -ceq 'orthographic') {
                Assert-SceneNumber $shot.ortho_height "$id ortho_height"
                if ($shot.ortho_height -le 0 -or $shot.Contains('fov_deg')) { throw "Invalid orthographic lens for '$id'." }
            } elseif (!$shot.projection -or !$shot.fov_deg -or $shot.Contains('ortho_height')) {
                throw "Invalid perspective lens for '$id'."
            }
            if ($shot.distance -le 0 -or [math]::Abs([double]$shot.pitch_deg) -gt 90) {
                throw "Invalid camera pose for '$id'."
            }
        }
        @{ directory = $Directory; doc = $doc; index = $index }
    } catch {
        Stop-Session invalid_capture "Cannot read capture set '$Directory': $($_.Exception.Message)"
    }
}

function Get-CaptureDifferences($A, $B, $Left, $Right) {
    foreach ($field in 'renderer','viewer_sha256','mode','background','lighting','floor','resolution') {
        if (($A[$field] -join ',') -cne ($B[$field] -join ',')) { $field }
    }
    if ($Left.projection -cne $Right.projection) { 'projection' }
    # Changing from eye/target to an angular preset can introduce roundoff.
    foreach ($field in 'position','target','yaw_deg','pitch_deg','distance','fov_deg','ortho_height') {
        if (!$Left.Contains($field) -or !$Right.Contains($field)) { continue }
        $x = @($Left[$field])
        $y = @($Right[$field])
        for ($i = 0; $i -lt $x.Count; $i++) {
            $delta = [double]$x[$i] - [double]$y[$i]
            if ($field -eq 'yaw_deg') { $delta = [math]::IEEERemainder($delta, 360) }
            if ([math]::Abs($delta) -gt 1e-9) { $field; break }
        }
    }
}

function Compare-SceneCaptures($Before, $After, $Output) {
    $a = Read-SceneCaptureSet $Before
    $b = Read-SceneCaptureSet $After
    $used = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    $ids = @($a.index.psbase.Keys) + @($b.index.psbase.Keys | Where-Object { !$a.index.Contains($_) })
    $comparisons = @(foreach ($id in $ids) {
        $left = $a.index[$id]
        $right = $b.index[$id]
        $changes = @()
        if (!$left) { $status = 'added' }
        elseif (!$right) { $status = 'removed' }
        else {
            $changes = @(Get-CaptureDifferences $a.doc $b.doc $left $right)
            $status = if ($changes.Count) { 'settings_changed' }
                elseif ($left.sha256 -eq $right.sha256) { 'unchanged' } else { 'changed' }
        }

        $file = Get-SceneImageName $id $used
        $tiles = @(foreach ($set in $a,$b) {
            $shot = $set.index[$id]
            if (!$shot) { continue }
            $side = if ($set -eq $a) { 'A   /   Before' } else { 'B   /   After' }
            $view = if ($shot.name) { "$($shot.name)   ·   $id" } else { $id }
            @{
                title = "$side    ·    $view"
                detail = "$($set.doc.resolution -join ' × ')    /    $($status.Replace('_',' '))"
                before = $set -eq $a
                size = $set.doc.resolution
                sha256 = $shot.sha256
                path = [IO.Path]::Combine($set.directory, $shot.file)
            }
        })
        $w, $h = $tiles[0].size
        if ($tiles.Count -eq 2) {
            $w = [math]::Max($w, $tiles[1].size[0])
            $h = [math]::Max($h, $tiles[1].size[1])
        }
        $scale = [math]::Min(1.0, 4096 / [math]::Max($w, $h))
        $width = [math]::Max(192, [int]($w * $scale))
        $height = [math]::Max(1, [int]($h * $scale))
        Write-SceneSheet (Join-Path $Output $file) $tiles $tiles.Count $width $height
        [ordered]@{ camera = $id; status = $status; file = $file; changes = $changes; panel_size = @($width, $height) }
    })
    $report = [ordered]@{ schema_version = 1; before = $a.doc; after = $b.doc; comparisons = $comparisons }
    Write-JsonFile (Join-Path $Output 'Compare.json') $report
    Write-SceneReport (Join-Path $Output 'Report.html') $a $b $comparisons
    $report
}

function Write-SceneReport($Path, $A, $B, $Comparisons) {
    $labels = [ordered]@{
        unchanged = '画面相同'; changed = '画面变化'; settings_changed = '拍摄条件变化'
        added = '新增视角'; removed = '移除视角'
    }
    $name = [Net.WebUtility]::HtmlEncode($A.doc.scene)
    if ($A.doc.scene -cne $B.doc.scene) { $name += ' → ' + [Net.WebUtility]::HtmlEncode($B.doc.scene) }
    $summary = foreach ($key in $labels.Keys) {
        $count = @($Comparisons | Where-Object status -eq $key).Count
        if ($count) { "$($labels[$key]) $count" }
    }
    $cards = foreach ($item in $Comparisons) {
        $id = $item.camera
        $label = $B.index[$id].name ?? $A.index[$id].name
        $title = [Net.WebUtility]::HtmlEncode($(if ($label) { "$label · $id" } else { $id }))
        $url = [uri]::EscapeDataString($item.file)
        $status = $item.status
        $meta = [ordered]@{ before = $A.index[$id]; after = $B.index[$id] }
        $details = [Net.WebUtility]::HtmlEncode((ConvertTo-Json -InputObject $meta -Depth 6))
        $swipe = ''
        if ($status -eq 'changed') {
            # Crop the two halves of the same local PNG. No server or source directories required.
            $swipe = @"
<details class="swipe"><summary>滑动对比与差异图</summary>
<label><input type="checkbox"> 显示差异（黑色表示相同）</label>
<div class="stack" style="aspect-ratio:$($item.panel_size -join '/')"><img src="$url" alt="修改后" loading="lazy"><img src="$url" alt="修改前" loading="lazy"></div>
<div class="control">修改前<input type="range" aria-label="左右对比" value="50">修改后</div></details>
"@
        }
        $warning = if ($item.changes.Count) {
            $fields = foreach ($field in $item.changes) {
                $old = $A.index[$id][$field] ?? $A.doc[$field]
                $new = $B.index[$id][$field] ?? $B.doc[$field]
                [Net.WebUtility]::HtmlEncode("$field　$($old -join ', ') → $($new -join ', ')")
            }
            "<p>拍摄条件不同，无法直接判断场景变化。<br>$($fields -join '<br>')</p>"
        }
        @"
<article class="$status">
<h2><span>$($labels[$status])</span>$title</h2>$warning
$swipe
<a href="$url"><img src="$url" alt="$title" loading="lazy"></a>
<details><summary>相机参数</summary><pre>$details</pre></details>
</article>
"@
    }
    [IO.File]::WriteAllText($Path, @"
<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>$name · 场景对比</title>
<style>
body{background:#0e151e;color:#eff6fc;font:15px/1.5 system-ui,sans-serif;max-width:1240px;margin:auto;padding:3vw;overflow-wrap:anywhere}
h1,h2{margin:.5rem 0}h2{font-size:1.15rem}a,summary{color:#9cb9d4}summary{cursor:pointer;padding:8px 0}
article{margin:2rem 0;padding:1.4vw;background:#16212e;border-radius:12px}img{display:block;width:100%}
span{color:#a4b3c6;font-size:.9rem;float:right;margin:3px 0 0 1em}.changed span,.added span,b{color:#7be8c6}
.settings_changed span,p,.removed span{color:#ffc984}pre{overflow:auto;font-size:13px}
.swipe[open]+a{display:none}.stack{position:relative;overflow:hidden;isolation:isolate;--split:50%}
.stack img{position:absolute;bottom:0;width:200%;left:-100%}.stack img+img{left:0;clip-path:inset(0 calc(100% - var(--split)/2) 0 0)}
.stack:after{content:'';position:absolute;inset:0 auto 0 var(--split);border-left:2px solid #fff}
label{display:block;margin-bottom:8px;cursor:pointer}input{accent-color:#7be8c6}
.control{display:flex;align-items:center;gap:1em;margin:10px 0}.control input{flex:1;min-width:0;cursor:ew-resize}
label:has(:checked)~.stack img+img{mix-blend-mode:difference;clip-path:none}
label:has(:checked)~.stack:after,label:has(:checked)~.control{display:none}
</style>
<b>AGENT ART　/　场景对比</b><h1>$name</h1>
A　修改前　→　B　修改后　·　$($Comparisons.Count) 个视角　·　<a href="Compare.json">资源与拍摄记录</a>
<div>$($summary -join '　·　')</div>
$($cards -join [Environment]::NewLine)
<script>
for (const slider of document.querySelectorAll('input[type=range]')) {
  const image = slider.closest('details').querySelector('.stack')
  slider.oninput = () => image.style.setProperty('--split', slider.value + '%')
}
</script></html>
"@)
}
