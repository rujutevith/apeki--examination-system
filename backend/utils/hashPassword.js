const bcrypt = require('bcryptjs');

const generateHash = async () => {
    const passwords = ['Admin@123', 'Teacher@123', 'Student@123'];
    
    console.log('Copy these hashes to your schema.sql:\n');
    
    for (const password of passwords) {
        const hash = await bcrypt.hash(password, 10);
        console.log(`${password} => ${hash}`);
    }
};

generateHash();