import requests

BASE_URL = "http://sangam.learnpunjabi.org/SindhiTransliteration.asmx/"

ENDPOINTS = {
    # Hindi (Devanagari) <-> Urdu. The Sangam service has no Gujarati
    # endpoint, so Gujarati is handled by the offline rule-based converter
    # (see gujarati.py / mapper.py) instead.
    ('hi-IN', 'ur-PK'): BASE_URL + 'Hindi2Urdu',
    ('ur-PK', 'hi-IN'): BASE_URL + 'Urdu2Hindi',
}

def online_transliterate(text: str, from_script: str, to_script: str, retry_attempts=5) -> str:
    """
    Transliterate the given `text` between required scripts using SANGAM API.

    Args:
        text (str): Text to be converted
        from_script (str): Source script (e.g., 'hi-IN')
        to_script (str): Target script (e.g., 'ur-PK')

    Returns:
        str: Transliterated text from SANGAM server
    """
    try:
        api_url = ENDPOINTS[(from_script, to_script)]
    except KeyError:
        raise ValueError(f"Unsupported conversion from {from_script} to {to_script}")

    for i in range(retry_attempts):
        try:
            response = requests.post(api_url, json={'input': text}, timeout=5)
            return response.json()['d']
        except (requests.exceptions.Timeout, KeyError):
            if i == retry_attempts - 1:
                raise
            continue

    raise requests.exceptions.Timeout("Failed to get response after multiple attempts.")


# Alias for easier use
convert = online_transliterate

if __name__ == '__main__':
    # Test cases (only Hindi <-> Urdu is offered by the Sangam service)
    print(convert('हिन्दुस्तानी', 'hi-IN', 'ur-PK'))
    print(convert('ہندوستانی', 'ur-PK', 'hi-IN'))
