# Relisten for Sonos

[![Build Status](https://ci.alecgorge.com/job/RelistenNet/job/relisten-sonos/job/master/badge/icon)](https://ci.alecgorge.com/job/RelistenNet/job/relisten-sonos/job/master/)

## Introduction

It's Relisten.net.. for Sonos.

Please contact team@relisten.net with your feedback. Thank you!

## Development

```
# install yarn (mac: brew install yarn)
$ yarn
$ node server.js
```


## Catalog client key

Set `RELISTEN_CLIENT_KEY` at runtime to the Sonos adapter key issued for the catalog
at `RELISTEN_API_BASE_URL` (or `RELISTEN_API_URL`, defaulting to `https://api.relisten.net`).
The adapter sends it on v4 track, artist and source requests. Leaving it unset keeps
requests keyless during rollout. Before enforcement, play a playlist track and verify
the adapter’s fingerprint in the catalog origin logs.

## Sonos Setup

https://gist.github.com/switz/02cc1f865356bdbba5f5213dab38cc63

## Playlist clips on Sonos

The User Service chooses the SMAPI object ID for each queue occurrence. Sonos resolves that ID to a stream. Mobile sends the requested bounds and keeps its own occurrence ID, even when the same track appears twice.

| Playback | SMAPI object ID | Queue duration |
| --- | --- | --- |
| Full track | `TrackU:<resolved-track-id>` | Recording duration |
| Clip | `ClipV1:<resolved-track-id>:<startMs>:<endMs>` | `endMs - startMs` in milliseconds |

### Queue contract for User Service and mobile

The proposed capability is `supports_clips` on `GET /v1/integrations/sonos/connection`. Until it is true, keep trimmed queues on the phone. Sending them to an older server could silently play the entire recording.

On handoff and queue edits, use optional `start_ms` and `end_ms` on each occurrence. Omit both for full tracks. For a clip, resolve the recording first. Default an absent start to zero, default an absent end to the recording duration and clamp an overshooting end to that duration. Reject a missing duration, unsupported MP3 or effective span under five seconds before dispatch. The bounds in the SMAPI ID are nonnegative decimal Int32 values without padding. The end is exclusive.

Snapshot both effective bounds on the occurrence and return them on queue and playback reads. Reordering keeps the cut. A different cut gets a new occurrence ID. Keep the requested and resolved recording IDs separate for edits and play history.

For `ClipV1:track_4rc5e1za2bvsrnnr0edzzj8rfs:60000:180000`, the cloud queue reports `audio/mpeg` and 120000 ms. SMAPI rounds duration up to whole seconds. At file second 90, use `position_millis: 30000` for handoff and seek. Returning to the phone at that position resumes 30 seconds into the cut, at file second 90.

### Warming and rollout

Mount `/home/alecgorge/music/clips` at `/data/nginx/clips` on every audio replica. Sonos resolves the track through the catalog and sends the provider path and the requested range to the audio server.

```text
/clips/v1/archive.org/download/tape/song.mp3/60000-180000.mp3
```

Under `/home/alecgorge/music` on relisten2, the recording path doubles as a directory name under `clips/v1`. List that directory to see every cached range for the recording.

```text
archive.org/download/tape/song.mp3
clips/v1/archive.org/download/tape/song.mp3/
    60000-180000.mp3
    90000-210000.mp3
```

nginx serves cached clips directly. The hourly eviction job counts the files in `clips/v1` against the same 2.4 TiB budget as Archive.org and Phish.in recordings. Keep `clips/locks` and `clips/work` outside that scan.

Resolve the example ID through `getMediaURI`. A `HEAD` on the returned URL prepares the clip. Repeat to verify `X-Clip-Cache: HIT` and check that `Range: bytes=0-99` returns 206 and 100 bytes. If cold downloads delay playback, warm the current and next clips with `HEAD` against the same URLs.

Deploy the shared mount and audio worker, then Sonos, then the User Service with the capability off. Test a real speaker with a test account before enabling the capability broadly. Verify seeking, automatic advance at the cut and transfer back to the phone. To roll back, stop emitting clip IDs first and keep serving existing queues until they drain.

## License

MIT

### curl

curl 'http://192.168.0.20:1400/customsd' -X POST -H 'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8' -H 'Accept-Language: en-US,en;q=0.5' -H 'Accept-Encoding: gzip, deflate' -H 'Content-Type: application/x-www-form-urlencoded' -H 'Origin: http://192.168.0.20:1400' -H 'DNT: 1' -H 'Connection: keep-alive' -H 'Referer: http://192.168.0.20:1400/customsd.htm' -H 'Upgrade-Insecure-Requests: 1' -H 'Sec-GPC: 1' --data-raw 'csrfToken=V0RIbyBGqwbi0mkoF7joP6JMgIA4IVVr&sid=240&name=Relisten+%28240%29&secureUri=http%3A%2F%2F192.168.0.19%3A3000%2Fmp3&pollInterval=5&authType=Anonymous&stringsVersion=1&stringsUri=http%3A%2F%2F192.168.0.19%3A3000%2Fstatic%2Fstrings.xml&presentationMapVersion=1&presentationMapUri=http%3A%2F%2F192.168.0.19%3A3000%2Fstatic%2Fpresentationmap.xml&manifestVersion=0&manifestUri=&containerType=MService&caps=search&caps=logging&caps=playbackLogging&caps=extendedMD'

.
