`// Test script to verify ML question generation
const fetch = require('node-fetch');

async function testMLQuestions() {
    try {
        console.log('Testing ML question generation...');
        
        const response = await fetch('http://localhost:3001/api/ai/generate-questions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                type: 'machine-learning',
                role: 'Machine Learning Engineer',
                level: 'mid',
                count: 5
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Generated ML questions:');
        data.questions.forEach((q, i) => {
            console.log(`${i + 1}. ${q}`);
        });
        
    } catch (error) {
        console.error('Error testing ML questions:', error.message);
    }
}

testMLQuestions();
