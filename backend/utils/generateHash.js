const bcrypt = require('bcryptjs');

const generateHashes = async () => {
    console.log('Generate these password hashes for your database:\n');
    
    const passwords = [
        { role: 'Admin', password: 'Admin@123' },
        { role: 'Teacher', password: 'Teacher@123' },
        { role: 'Student', password: 'Student@123' }
    ];
    
    for (const item of passwords) {
        const hash = await bcrypt.hash(item.password, 10);
        console.log(`${item.role}: ${item.password} => ${hash}`);
    }
};

generateHashes();