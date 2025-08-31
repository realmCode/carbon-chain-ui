import requests

headers = {
    'Accept': '*/*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Content-Type': 'application/json',
    'Origin': 'http://localhost:8080',
    'Pragma': 'no-cache',
    'Referer': 'http://localhost:8080/',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'cross-site',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36',
    'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
}

json_data = {
    'credit_id': '68b3f61dd7912bafa0a850df',
    'owner_account_id': '68b3f61cd7912bafa0a850d9',
    'amount_g': 3000,
    'reason': 'Demo retirement for offset claims',
    'owner_signature_hex': '9546a8ee119ed8b82fe9e91f0d52debd880b90cb35ec732dc26f43f0c3e6a3335f9097abca667aad88bd9c37051991b7456a9d71d4bbad4277c900358d4d8101',
}

response = requests.post('http://127.0.0.1:5000/api/v1/credits/retire', headers=headers, json=json_data)
print(response.text)
# Note: json_data will not be serialized by requests
# exactly as it was in the original request.
#data = '{"credit_id":"68b3f61dd7912bafa0a850df","owner_account_id":"68b3f61cd7912bafa0a850d9","amount_g":3000,"reason":"Demo retirement for offset claims","owner_signature_hex":"9546a8ee119ed8b82fe9e91f0d52debd880b90cb35ec732dc26f43f0c3e6a3335f9097abca667aad88bd9c37051991b7456a9d71d4bbad4277c900358d4d8101"}'
#response = requests.post('http://127.0.0.1:5000/api/v1/credits/retire', headers=headers, data=data)