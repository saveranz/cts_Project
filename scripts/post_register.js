import fetch from 'node-fetch';

async function main(){
  const url = 'http://localhost:3000/register';
  const payload = {
    name: 'Test Student',
    email: 'teststudent@example.com',
    password: 'password123',
    studentId: '00418',
    course: 'BSIT',
    year: '1',
    section: 'A'
  };

  try{
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(payload)
    });
    console.log('Status:', res.status);
    const text = await res.text();
    console.log('Response body snippet:', text.slice(0, 400));
  } catch (err){
    console.error('POST error:', err);
  }
}

main();
