import { verifyPresentationV1 } from '@concordium/rust-bindings/uniffi/wallet';

import { stringify } from '../../../src/json-bigint.js';
import { fromJSON, verify } from '../../../src/wasm/VerifiablePresentationV1/proof.js';
import type { RequestJSON } from '../../../src/wasm/VerifiablePresentationV1/proof.js';
import { TESTNET_GLOBAL_CONTEXT } from './constants.js';

jest.mock('@concordium/rust-bindings/uniffi/wallet', () => ({ verifyPresentationV1: jest.fn() }));

test('synchronous V1 presentation verification preserves integer attributes as bigints', () => {
    const request: RequestJSON = {
        type: 'ConcordiumVerifiablePresentationRequestV1',
        context: { type: 'ConcordiumContextInformationV1', given: [], requested: [] },
        subjectClaims: [
            {
                type: ['ConcordiumSubjectClaimsV1', 'ConcordiumIdBasedSubjectClaims'],
                issuer: 'did:ccd:testnet:idp:0',
                statement: [{ type: 'AttributeValue', attributeTag: 'test', attributeValue: 42n }],
            },
        ],
    };
    (verifyPresentationV1 as jest.Mock).mockReturnValue(stringify(request));

    const presentation = fromJSON({
        type: ['VerifiablePresentation', 'ConcordiumVerifiablePresentationV1'],
        presentationContext: request.context,
        verifiableCredential: [],
        proof: { type: 'ConcordiumWeakLinkingProofV1', proofValue: '', created: '' },
    });
    const verified = verify(presentation, TESTNET_GLOBAL_CONTEXT, []);
    expect(verified).toMatchObject({
        type: 'success',
        result: { subjectClaims: [{ statement: [{ attributeValue: 42n }] }] },
    });
});
