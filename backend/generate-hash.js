const bcrypt = require('bcryptjs');

const generateHashes = async () => {
    console.log('\n=== GENERATE PASSWORD HASHES ===\n');
    
    const passwords = [
        { role: 'Admin', password: 'Admin@123' },
        { role: 'Teacher', password: 'Teacher@123' },
        { role: 'Student', password: 'Student@123' }
    ];
    
    for (const item of passwords) {
        const hash = await bcrypt.hash(item.password, 10);
        console.log(`${item.role} password "${item.password}" =>`);
        console.log(`Hash: ${hash}\n`);
    }
};

generateHashes();