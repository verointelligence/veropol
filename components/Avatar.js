'use client';

import { useState } from 'react';

export default function Avatar({ username, name, version = 0 }) {
    const [failed, setFailed] = useState(false);
    const photo = Number(version) > 0 && !failed;
    const letter = String(name || username || '?').slice(0, 1).toUpperCase();
    return (
        <div className={'avatar-circle' + (photo ? ' has-photo' : '')} aria-hidden="true">
            {photo ? (
                <img src={'/avatar/' + encodeURIComponent(username) + '?v=' + version} alt="" width="256" height="256" decoding="async" onError={() => setFailed(true)} />
            ) : letter}
        </div>
    );
}
