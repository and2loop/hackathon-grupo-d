import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  catalog, course, findQuestion, findSegment, getQuestionTarget, getQuestions, getTestSlots,
} from '../../src/data/catalog.js';

// Integridad del banco de preguntas (lo genera el pipeline del catálogo: agents/banco-preguntas.md).
const lessons = course.modules.flatMap((module) => module.lessons);
const withBank = lessons.filter((lesson) => lesson.id !== '1.1');

test('el catálogo usa el esquema 3, con preguntas clave', () => {
  assert.equal(catalog.schemaVersion, 3);
  assert.deepEqual(getQuestions('1.1'), []);
  assert.deepEqual(getTestSlots('1.1'), []);
});

test('cada pregunta apunta a un tramo de su lección y tiene 4 opciones distintas y una correcta válida', () => {
  const seen = new Set();
  for (const lesson of lessons) {
    for (const question of lesson.questions) {
      const where = question.id;
      assert.ok(question.id.startsWith(`${lesson.id}-q`), where);
      assert.ok(!seen.has(question.id), `${where} repetida`);
      seen.add(question.id);
      assert.equal(findSegment(question.segmentId)?.lesson.id, lesson.id, `${where}: tramo ${question.segmentId}`);
      assert.equal(getQuestionTarget(question)?.id, question.segmentId, where);
      assert.equal(question.options.length, 4, where);
      assert.equal(new Set(question.options.map((option) => option.trim().toLowerCase())).size, 4, where);
      assert.ok(Number.isInteger(question.correct) && question.correct >= 0 && question.correct < 4, where);
      assert.ok(question.prompt.trim() && question.explanation.trim(), where);
      assert.equal(findQuestion(question.id)?.lesson.id, lesson.id, where);
    }
  }
});

test('las lecciones con banco tienen 24–30 preguntas y un test fijo de 8 claves con 3 variantes del mismo tramo', () => {
  for (const lesson of withBank) {
    const questions = getQuestions(lesson.id);
    assert.ok(questions.length >= 24 && questions.length <= 30, `${lesson.id}: ${questions.length} preguntas`);
    const slots = getTestSlots(lesson.id);
    assert.equal(slots.length, 8, lesson.id);
    slots.forEach((variants, index) => {
      assert.equal(variants.length, 3, `${lesson.id} clave ${index + 1}`);
      assert.ok(variants.every((question) => question.testSlot === index + 1), `${lesson.id} clave ${index + 1}`);
      assert.equal(new Set(variants.map((question) => question.segmentId)).size, 1, `${lesson.id} clave ${index + 1}`);
    });
    const review = questions.filter((question) => question.testSlot === null);
    assert.equal(review.length, questions.length - 24, lesson.id);
  }
});

test('la respuesta correcta no cae siempre en la misma letra', () => {
  for (const lesson of withBank) {
    const counts = [0, 0, 0, 0];
    for (const question of getQuestions(lesson.id)) counts[question.correct]++;
    assert.ok(Math.max(...counts) <= 0.4 * getQuestions(lesson.id).length, `${lesson.id}: ${counts}`);
  }
});
