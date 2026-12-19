import { readFile } from 'node:fs/promises'

const dump=await readFile('D:/MariaDB_Backup_2026_12_19/pre009-20261219-113916/logical/all-databases.sql','utf8')
const statement=(dump.match(/CREATE TABLE(?: IF NOT EXISTS)?\s+(?:`[^`]+`\.)?`users`\s*\([\s\S]*?\)\s*ENGINE=[^;]*;/i)||[])[0]
if(!statement){console.log(JSON.stringify({usersDefinitionFound:false}));process.exit(0)}
const definition=statement.slice(statement.indexOf('(')+1,statement.lastIndexOf(')'))
const lines=definition.split(/\r?\n/).map(line=>line.trim()).filter(line=>/^`/.test(line))
const columns=lines.map(line=>({name:line.match(/^`([^`]+)`/)?.[1],type:line.match(/^`[^`]+`\s+([^ ,]+)/)?.[1],nullable:/\bNULL\b/i.test(line)&&! /\bNOT NULL\b/i.test(line)}))
console.log(JSON.stringify({usersDefinitionFound:true,email:columns.find(column=>column.name==='email'),username:columns.find(column=>column.name==='username')||null,columnNames:columns.map(column=>column.name)}))
